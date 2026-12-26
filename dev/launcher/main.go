// Package main 实现 Logcatapult 最外层轻量原生启动器（macOS / Linux / Windows 通用）。
//
// 设计目标：
// 1. 以极小的纯 Go 标准库二进制（无第三方依赖、无 CGO）作为最外层入口；
// 2. 优先使用 dev/libs/ 下的便携 Node 运行时（未下载时回退系统 PATH 中的 node），
//    调用外部编译后的 JS 脚本（默认 dev/app/dist/index.js）；
// 3. 后续修改或热替换 JS 逻辑时无需重新编译最外层 exe / 可执行文件。
package main

import (
	"errors"
	"fmt"
	"os"
	"os/exec"
	"os/signal"
	"path/filepath"
	"runtime"
	"syscall"
)

// nodeBinaryInfo 描述寻址到的 Node.js 运行时及其来源。
type nodeBinaryInfo struct {
	path   string
	source string
}

// resolveRootDir 基于当前可执行文件真实路径推导项目根目录（解析符号链接），
// 确保无论用户在哪个工作目录下启动或双击 exe，都能准确定位同级的 config.yaml 与 dev/ 目录。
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

// isExecutableFile 判断路径是否存在且为常规文件。
func isRegularFile(targetPath string) bool {
	info, err := os.Stat(targetPath)
	return err == nil && !info.IsDir()
}

// resolveNodeBinary 按以下优先级寻址 Node.js 运行时：
//  1. 环境变量 LOGCATAPULT_NODE（用于调试或显式指定自定义 Node 路径）；
//  2. 内置便携运行时：<rootDir>/dev/libs/node[.exe] 或 <rootDir>/libs/node[.exe]；
//  3. 系统环境变量 PATH 中的 node。
func resolveNodeBinary(rootDir string) (nodeBinaryInfo, error) {
	if envNode := os.Getenv("LOGCATAPULT_NODE"); envNode != "" {
		if isRegularFile(envNode) {
			return nodeBinaryInfo{path: envNode, source: "env:LOGCATAPULT_NODE"}, nil
		}
		return nodeBinaryInfo{}, fmt.Errorf("环境变量 LOGCATAPULT_NODE 指向的文件不存在: %s", envNode)
	}

	nodeName := "node"
	if runtime.GOOS == "windows" {
		nodeName = "node.exe"
	}

	// 兼容源码仓库布局（dev/libs/）与独立分发包布局（libs/）
	candidates := []struct {
		path   string
		source string
	}{
		{filepath.Join(rootDir, "dev", "libs", nodeName), "bundled:dev/libs"},
		{filepath.Join(rootDir, "libs", nodeName), "bundled:libs"},
	}
	for _, candidate := range candidates {
		if isRegularFile(candidate.path) {
			return nodeBinaryInfo{path: candidate.path, source: candidate.source}, nil
		}
	}

	if systemNode, err := exec.LookPath("node"); err == nil {
		return nodeBinaryInfo{path: systemNode, source: "system:PATH"}, nil
	}

	return nodeBinaryInfo{}, errors.New(
		"未找到可用的 Node.js 运行时（dev/libs/ 与系统 PATH 均未检测到）。\n" +
			"请运行 node dev/scripts/src/download-node.ts 下载便携 Node，或安装 Node.js >= 20。",
	)
}

// resolveDefaultScript 寻址默认业务入口 JS 脚本。
// 同时兼容仓库布局（dev/app/dist/index.js）与精简分发布局（app/dist/index.js）。
func resolveDefaultScript(rootDir string) (string, error) {
	candidates := []string{
		filepath.Join(rootDir, "dev", "app", "dist", "index.js"),
		filepath.Join(rootDir, "app", "dist", "index.js"),
	}
	for _, candidate := range candidates {
		if isRegularFile(candidate) {
			return candidate, nil
		}
	}
	return "", fmt.Errorf(
		"未找到入口 JS 脚本（已检查 dev/app/dist/index.js 与 app/dist/index.js）。\n"+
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

	nodeInfo, err := resolveNodeBinary(rootDir)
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
	// 注入项目根目录与 Node 来源信息，供 JS 层定位 config.yaml、logs/ 与打印自检信息
	cmd.Env = append(
		os.Environ(),
		"LOGCATAPULT_ROOT="+rootDir,
		"LOGCATAPULT_NODE_SOURCE="+nodeInfo.source,
	)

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
