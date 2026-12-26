// Package main 实现 Logcatapult 最外层轻量原生启动器（macOS / Linux / Windows 通用）。
//
// 设计目标：
// 1. 以极小的纯 Go 标准库二进制（无第三方依赖、无 CGO）作为最外层入口；
// 2. 优先使用内置多架构目录（dev/libs/<os>-<arch>/ 或 libs/<os>-<arch>/）及扁平目录（libs/）
//    下的便携 Node 运行时，并自动剥离宿主机 NODE_OPTIONS / NODE_PATH 环境变量防止版本污染；
// 3. 回退系统 PATH 中的 node 时强制执行最低版本守门校验；
// 4. 默认运行打包后的单文件 JS（dev/app/dist/index.mjs 或 app/dist/index.mjs），
//    修改或热替换 JS 逻辑时无需重新编译最外层 exe / 可执行文件。
package main

import (
	"context"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"regexp"
	"runtime"
	"strconv"
	"strings"
	"syscall"
	"time"
)

const nodeProbeTimeout = 3 * time.Second

var nodeVersionRegex = regexp.MustCompile(`^v?(\d+)\.(\d+)(?:\.(\d+))?`)

// nodeBinaryInfo 描述寻址到的 Node.js 运行时及其来源、版本与是否内置。
type nodeBinaryInfo struct {
	path      string
	source    string
	version   string
	isBundled bool
}

type nodeCandidate struct {
	path   string
	source string
}

// resolveRootDir 基于当前可执行文件真实路径推导项目根目录（解析符号链接），
// 确保无论用户在哪个工作目录下启动或双击 exe，都能准确定位同级的 config.yaml 与 app/ / libs/ 目录。
func resolveRootDir() (string, error) {
	exePath, err := os.Executable()
	if err != nil {
		return "", fmt.Errorf("无法获取启动器路径: %w", err)
	}
	if realPath, err := filepath.EvalSymlinks(exePath); err == nil {
		exePath = realPath
	}
	return filepath.Dir(exePath), nil
}

// isRegularFile 判断路径是否存在且为常规文件。
func isRegularFile(targetPath string) bool {
	info, err := os.Stat(targetPath)
	return err == nil && !info.IsDir()
}

// runtimeArchTags 返回当前 Go 架构对应的目录标签优先级（如 amd64 -> x64, amd64）。
func runtimeArchTags() []string {
	if runtime.GOARCH == "amd64" {
		return []string{"x64", "amd64"}
	}
	return []string{runtime.GOARCH}
}

// buildBundledNodeCandidates 生成内置便携 Node 候选路径列表（多架构优先，兼容扁平旧布局）。
func buildBundledNodeCandidates(rootDir string) []nodeCandidate {
	nodeName := "node"
	if runtime.GOOS == "windows" {
		nodeName = "node.exe"
	}

	var candidates []nodeCandidate
	archTags := runtimeArchTags()

	for _, archTag := range archTags {
		tag := runtime.GOOS + "-" + archTag
		candidates = append(candidates, nodeCandidate{
			path:   filepath.Join(rootDir, "dev", "libs", tag, nodeName),
			source: "bundled:dev/libs/" + tag,
		})
	}
	for _, archTag := range archTags {
		tag := runtime.GOOS + "-" + archTag
		candidates = append(candidates, nodeCandidate{
			path:   filepath.Join(rootDir, "libs", tag, nodeName),
			source: "bundled:libs/" + tag,
		})
	}

	candidates = append(candidates,
		nodeCandidate{
			path:   filepath.Join(rootDir, "dev", "libs", nodeName),
			source: "bundled:dev/libs",
		},
		nodeCandidate{
			path:   filepath.Join(rootDir, "libs", nodeName),
			source: "bundled:libs",
		},
	)

	return candidates
}

// buildSanitizedEnv 过滤宿主机中可能污染内置 Node 运行时的环境变量（NODE_OPTIONS / NODE_PATH）。
func buildSanitizedEnv(baseEnv []string, stripNodeEnv bool) []string {
	if !stripNodeEnv {
		return append([]string(nil), baseEnv...)
	}
	filtered := make([]string, 0, len(baseEnv))
	for _, entry := range baseEnv {
		key, _, hasEq := strings.Cut(entry, "=")
		if !hasEq {
			filtered = append(filtered, entry)
			continue
		}
		upperKey := strings.ToUpper(key)
		if upperKey == "NODE_OPTIONS" || upperKey == "NODE_PATH" {
			continue
		}
		filtered = append(filtered, entry)
	}
	return filtered
}

// envValue 从环境变量切片中读取指定键的值。
func envValue(baseEnv []string, targetKey string) string {
	for i := len(baseEnv) - 1; i >= 0; i-- {
		key, val, hasEq := strings.Cut(baseEnv[i], "=")
		if hasEq && key == targetKey {
			return val
		}
	}
	return ""
}

// buildChildEnv 构造传递给 Node 子进程的环境变量：
// - 使用内置 Node 时默认剥离宿主机 NODE_OPTIONS 与 NODE_PATH（可通过 LOGCATAPULT_KEEP_NODE_OPTIONS=1 保留）；
// - 始终注入最新的 LOGCATAPULT_ROOT 与 LOGCATAPULT_NODE_SOURCE。
func buildChildEnv(baseEnv []string, rootDir string, nodeInfo nodeBinaryInfo) []string {
	keepNodeOpts := envValue(baseEnv, "LOGCATAPULT_KEEP_NODE_OPTIONS") == "1"
	stripNodeEnv := nodeInfo.isBundled && !keepNodeOpts
	sanitized := buildSanitizedEnv(baseEnv, stripNodeEnv)

	result := make([]string, 0, len(sanitized)+2)
	for _, entry := range sanitized {
		key, _, hasEq := strings.Cut(entry, "=")
		if hasEq && (key == "LOGCATAPULT_ROOT" || key == "LOGCATAPULT_NODE_SOURCE") {
			continue
		}
		result = append(result, entry)
	}
	result = append(result,
		"LOGCATAPULT_ROOT="+rootDir,
		"LOGCATAPULT_NODE_SOURCE="+nodeInfo.source,
	)
	return result
}

// parseNodeVersion 解析 `node -v` 输出的主次版本号。
func parseNodeVersion(raw string) (version string, major int, minor int, err error) {
	trimmed := strings.TrimSpace(raw)
	matches := nodeVersionRegex.FindStringSubmatch(trimmed)
	if len(matches) < 3 {
		return "", 0, 0, fmt.Errorf("无法解析 Node.js 版本输出：%q", trimmed)
	}
	major, err = strconv.Atoi(matches[1])
	if err != nil {
		return "", 0, 0, fmt.Errorf("解析 Node 主版本号失败：%w", err)
	}
	minor, err = strconv.Atoi(matches[2])
	if err != nil {
		return "", 0, 0, fmt.Errorf("解析 Node 次版本号失败：%w", err)
	}
	if !strings.HasPrefix(trimmed, "v") {
		trimmed = "v" + trimmed
	}
	return trimmed, major, minor, nil
}

// meetsMinVersion 判断实际 Node 主次版本是否满足最低要求。
func meetsMinVersion(major, minor, minMajor, minMinor int) bool {
	if major != minMajor {
		return major > minMajor
	}
	return minor >= minMinor
}

// probeNodeVersion 带超时探测指定 Node 可执行文件的版本号；
// 探测内置 Node 时会剥离宿主机 NODE_OPTIONS / NODE_PATH 以防被外部非法参数搞崩。
func probeNodeVersion(nodePath string, stripEnv bool) (version string, major int, minor int, err error) {
	ctx, cancel := context.WithTimeout(context.Background(), nodeProbeTimeout)
	defer cancel()

	cmd := exec.CommandContext(ctx, nodePath, "-v")
	if stripEnv {
		cmd.Env = buildSanitizedEnv(os.Environ(), true)
	}
	out, err := cmd.Output()
	if err != nil {
		return "", 0, 0, err
	}
	return parseNodeVersion(string(out))
}

// requiredNodeVersion 计算目标脚本所需的最低 Node.js 版本（.ts 源码直跑需 >= 22.18，其余 >= 20.0）。
func requiredNodeVersion(customScript string) (minMajor int, minMinor int) {
	if customScript != "" && strings.HasSuffix(strings.ToLower(customScript), ".ts") {
		return 22, 18
	}
	return 20, 0
}

// resolveNodeBinary 按以下优先级寻址并校验 Node.js 运行时版本：
//  1. 环境变量 LOGCATAPULT_NODE（显式指定，不满足版本要求直接报错）；
//  2. 内置便携运行时（多架构目录优先，兼容扁平目录；单个损坏文件告警后继续尝试下一候选）；
//  3. 系统环境变量 PATH 中的 node（强制版本守门）。
func resolveNodeBinary(rootDir string, minMajor, minMinor int) (nodeBinaryInfo, error) {
	if envNode := os.Getenv("LOGCATAPULT_NODE"); envNode != "" {
		if !isRegularFile(envNode) {
			return nodeBinaryInfo{}, fmt.Errorf("环境变量 LOGCATAPULT_NODE 指向的文件不存在: %s", envNode)
		}
		version, major, minor, err := probeNodeVersion(envNode, false)
		if err != nil {
			return nodeBinaryInfo{}, fmt.Errorf("无法执行 LOGCATAPULT_NODE 指定的 Node（%s）: %w", envNode, err)
		}
		if !meetsMinVersion(major, minor, minMajor, minMinor) {
			return nodeBinaryInfo{}, fmt.Errorf(
				"LOGCATAPULT_NODE 指定的 Node 版本过低：%s（当前运行至少需要 v%d.%d.0）",
				version, minMajor, minMinor,
			)
		}
		return nodeBinaryInfo{
			path:      envNode,
			source:    "env:LOGCATAPULT_NODE",
			version:   version,
			isBundled: false,
		}, nil
	}

	for _, candidate := range buildBundledNodeCandidates(rootDir) {
		if !isRegularFile(candidate.path) {
			continue
		}
		version, major, minor, err := probeNodeVersion(candidate.path, true)
		if err != nil {
			fmt.Fprintf(os.Stderr, "[launcher] 警告：内置运行时 %s 无法执行（可能架构不匹配或文件损坏），尝试下一个候选：%v\n", candidate.path, err)
			continue
		}
		if !meetsMinVersion(major, minor, minMajor, minMinor) {
			fmt.Fprintf(os.Stderr, "[launcher] 警告：内置运行时 %s 版本过低（%s < v%d.%d.0），尝试下一个候选。\n", candidate.path, version, minMajor, minMinor)
			continue
		}
		return nodeBinaryInfo{
			path:      candidate.path,
			source:    candidate.source,
			version:   version,
			isBundled: true,
		}, nil
	}

	if systemNode, err := exec.LookPath("node"); err == nil {
		version, major, minor, probeErr := probeNodeVersion(systemNode, false)
		if probeErr != nil {
			return nodeBinaryInfo{}, fmt.Errorf("检测到系统 node（%s），但执行 -v 校验失败：%w", systemNode, probeErr)
		}
		if !meetsMinVersion(major, minor, minMajor, minMinor) {
			return nodeBinaryInfo{}, fmt.Errorf(
				"检测到系统 Node.js 版本过低（%s，位于 %s），至少需要 v%d.%d.0。\n"+
					"请将对应平台的便携 Node 放入 libs/%s-%s/ 目录（或运行 node dev/scripts/src/download-node.ts），或升级系统 Node.js。",
				version, systemNode, minMajor, minMinor, runtime.GOOS, runtimeArchTags()[0],
			)
		}
		return nodeBinaryInfo{
			path:      systemNode,
			source:    "system:PATH",
			version:   version,
			isBundled: false,
		}, nil
	}

	return nodeBinaryInfo{}, fmt.Errorf(
		"未找到可用的 Node.js 运行时（内置 libs/ 目录与系统 PATH 均未检测到可用版本 >= v%d.%d.0）。\n"+
			"请运行 node dev/scripts/src/download-node.ts 下载便携 Node，或安装 Node.js >= v%d.%d.0。",
		minMajor, minMinor, minMajor, minMinor,
	)
}

// resolveDefaultScript 寻址默认业务入口脚本。
// 优先命中单文件打包产物（index.mjs），同时兼容旧版 tsc 输出（index.js）以及仓库布局 / 精简分发布局。
func resolveDefaultScript(rootDir string) (string, error) {
	candidates := []string{
		filepath.Join(rootDir, "dev", "app", "dist", "index.mjs"),
		filepath.Join(rootDir, "dev", "app", "dist", "index.js"),
		filepath.Join(rootDir, "app", "dist", "index.mjs"),
		filepath.Join(rootDir, "app", "dist", "index.js"),
	}
	for _, candidate := range candidates {
		if isRegularFile(candidate) {
			return candidate, nil
		}
	}
	return "", fmt.Errorf(
		"未找到入口 JS 脚本（已检查 dev/app/dist/index.{mjs,js} 与 app/dist/index.{mjs,js}）。\n"+
			"请先运行 ./dev/build.sh（Windows 下运行 dev\\build.bat）完成编译。根目录: %s",
		rootDir,
	)
}

// parseLauncherArgs 解析启动器自身消费的参数（--launcher-info 与 --script <path.js>），
// 其余参数全部原样透传给目标 JS 脚本。
func parseLauncherArgs(args []string) (showInfo bool, customScript string, scriptArgs []string, err error) {
	if len(args) > 0 && args[0] == "--launcher-info" {
		return true, "", nil, nil
	}

	if len(args) > 0 && args[0] == "--script" {
		if len(args) < 2 || args[1] == "" {
			return false, "", nil, errors.New("缺少 --script 参数值，用法: logcatapult --script <path.js> [args...]")
		}
		return false, args[1], args[2:], nil
	}

	return false, "", args, nil
}

func main() {
	rootDir, err := resolveRootDir()
	if err != nil {
		fmt.Fprintf(os.Stderr, "[launcher] 错误：%v\n", err)
		os.Exit(1)
	}

	showInfo, customScript, scriptArgs, err := parseLauncherArgs(os.Args[1:])
	if err != nil {
		fmt.Fprintf(os.Stderr, "[launcher] 参数错误：%v\n", err)
		os.Exit(1)
	}

	minMajor, minMinor := requiredNodeVersion(customScript)
	nodeInfo, err := resolveNodeBinary(rootDir, minMajor, minMinor)
	if err != nil {
		fmt.Fprintf(os.Stderr, "[launcher] 错误：%v\n", err)
		os.Exit(1)
	}

	// 若指定了 --launcher-info，仅输出寻址结果便于诊断，不启动业务 JS
	if showInfo {
		defaultScript, scriptErr := resolveDefaultScript(rootDir)
		if scriptErr != nil {
			defaultScript = "(未编译)"
		}
		fmt.Printf("rootDir:       %s\n", rootDir)
		fmt.Printf("nodeBinary:    %s (%s)\n", nodeInfo.path, nodeInfo.source)
		fmt.Printf("nodeVersion:   %s\n", nodeInfo.version)
		fmt.Printf("defaultScript: %s\n", defaultScript)
		return
	}

	var targetScript string
	if customScript != "" {
		if filepath.IsAbs(customScript) {
			targetScript = filepath.Clean(customScript)
		} else {
			// 自定义脚本路径优先按当前工作目录解析，便于在任意目录测试临时脚本
			targetScript, err = filepath.Abs(customScript)
			if err != nil {
				fmt.Fprintf(os.Stderr, "[launcher] 无法解析脚本路径 %s：%v\n", customScript, err)
				os.Exit(1)
			}
		}
		if !isRegularFile(targetScript) {
			fmt.Fprintf(os.Stderr, "[launcher] 指定的 JS 脚本不存在：%s\n", targetScript)
			os.Exit(1)
		}
	} else {
		targetScript, err = resolveDefaultScript(rootDir)
		if err != nil {
			fmt.Fprintf(os.Stderr, "[launcher] 错误：%v\n", err)
			os.Exit(1)
		}
	}

	// 组装子进程参数：[targetScript, ...scriptArgs]，直连标准输入/输出/错误流
	cmdArgs := append([]string{targetScript}, scriptArgs...)
	cmd := exec.Command(nodeInfo.path, cmdArgs...)
	cmd.Stdin = os.Stdin
	cmd.Stdout = os.Stdout
	cmd.Stderr = os.Stderr
	// 注入项目根目录与 Node 来源信息，并在使用内置 Node 时剥离宿主机 NODE_OPTIONS / NODE_PATH 污染
	cmd.Env = buildChildEnv(os.Environ(), rootDir, nodeInfo)

	if err := cmd.Start(); err != nil {
		fmt.Fprintf(os.Stderr, "[launcher] 启动 Node 进程失败：%v\n", err)
		os.Exit(1)
	}

	// 捕获 SIGINT / SIGTERM 并转发给 Node 子进程，确保流式日志缓冲区完成刷盘后优雅退出
	sigCh := make(chan os.Signal, 2)
	signal.Notify(sigCh, os.Interrupt, syscall.SIGTERM)
	doneCh := make(chan struct{})
	go func() {
		for {
			select {
			case sig := <-sigCh:
				if cmd.Process != nil {
					_ = cmd.Process.Signal(sig)
				}
			case <-doneCh:
				return
			}
		}
	}()

	waitErr := cmd.Wait()
	close(doneCh)
	signal.Stop(sigCh)

	if waitErr != nil {
		var exitErr *exec.ExitError
		if errors.As(waitErr, &exitErr) {
			os.Exit(exitErr.ExitCode())
		}
		fmt.Fprintf(os.Stderr, "[launcher] 等待子进程异常：%v\n", waitErr)
		os.Exit(1)
	}
}
