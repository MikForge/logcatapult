package main

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func createTempFile(t *testing.T, targetPath string, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(targetPath), 0o755); err != nil {
		t.Fatalf("failed to create parent directory: %v", err)
	}
	if err := os.WriteFile(targetPath, []byte(content), 0o755); err != nil {
		t.Fatalf("failed to write temp file: %v", err)
	}
}

func createFakeNode(t *testing.T, targetPath string, versionOutput string) {
	t.Helper()
	script := "#!/bin/sh\necho \"" + versionOutput + "\"\n"
	createTempFile(t, targetPath, script)
}

func TestParseLauncherArgs(t *testing.T) {
	t.Run("default passthrough", func(t *testing.T) {
		showInfo, script, args, err := parseLauncherArgs([]string{"--check", "--config", "a.yaml"})
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if showInfo || script != "" {
			t.Fatalf("expected passthrough mode, got showInfo=%v script=%q", showInfo, script)
		}
		if len(args) != 3 || args[0] != "--check" || args[1] != "--config" || args[2] != "a.yaml" {
			t.Fatalf("unexpected passthrough args: %v", args)
		}
	})

	t.Run("launcher info flag", func(t *testing.T) {
		showInfo, script, args, err := parseLauncherArgs([]string{"--launcher-info"})
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if !showInfo || script != "" || args != nil {
			t.Fatalf("unexpected result: showInfo=%v script=%q args=%v", showInfo, script, args)
		}
	})

	t.Run("custom script flag", func(t *testing.T) {
		showInfo, script, args, err := parseLauncherArgs([]string{"--script", "./custom.mjs", "foo", "bar"})
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if showInfo || script != "./custom.mjs" {
			t.Fatalf("unexpected result: showInfo=%v script=%q", showInfo, script)
		}
		if len(args) != 2 || args[0] != "foo" || args[1] != "bar" {
			t.Fatalf("unexpected script args: %v", args)
		}
	})

	t.Run("missing script value", func(t *testing.T) {
		if _, _, _, err := parseLauncherArgs([]string{"--script"}); err == nil {
			t.Fatalf("expected error for missing --script value")
		}
		if _, _, _, err := parseLauncherArgs([]string{"--script", ""}); err == nil {
			t.Fatalf("expected error for empty --script value")
		}
	})
}

func TestBuildChildEnv(t *testing.T) {
	baseEnv := []string{
		"PATH=/usr/bin",
		"NODE_OPTIONS=--openssl-legacy-provider",
		"node_path=/old/modules",
		"LOGCATAPULT_ROOT=/stale",
		"LOGCATAPULT_NODE_SOURCE=stale",
	}

	t.Run("strips NODE_OPTIONS and NODE_PATH for bundled node", func(t *testing.T) {
		got := buildChildEnv(baseEnv, "/new/root", nodeBinaryInfo{
			path:      "/new/root/libs/node",
			source:    "bundled:libs",
			version:   "v24.24.0",
			isBundled: true,
		})
		joined := strings.Join(got, "\n")
		if strings.Contains(strings.ToUpper(joined), "NODE_OPTIONS=") {
			t.Fatalf("expected NODE_OPTIONS stripped, got: %v", got)
		}
		if strings.Contains(strings.ToUpper(joined), "NODE_PATH=") {
			t.Fatalf("expected NODE_PATH stripped, got: %v", got)
		}
		if envValue(got, "LOGCATAPULT_ROOT") != "/new/root" {
			t.Fatalf("expected updated LOGCATAPULT_ROOT, got: %v", got)
		}
		if envValue(got, "LOGCATAPULT_NODE_SOURCE") != "bundled:libs" {
			t.Fatalf("expected updated LOGCATAPULT_NODE_SOURCE, got: %v", got)
		}
	})

	t.Run("keeps NODE_OPTIONS when opt-out env set or using system node", func(t *testing.T) {
		keepEnv := append(append([]string(nil), baseEnv...), "LOGCATAPULT_KEEP_NODE_OPTIONS=1")
		gotBundled := buildChildEnv(keepEnv, "/new/root", nodeBinaryInfo{
			source:    "bundled:libs",
			isBundled: true,
		})
		if envValue(gotBundled, "NODE_OPTIONS") != "--openssl-legacy-provider" {
			t.Fatalf("expected NODE_OPTIONS preserved when LOGCATAPULT_KEEP_NODE_OPTIONS=1, got: %v", gotBundled)
		}

		gotSystem := buildChildEnv(baseEnv, "/new/root", nodeBinaryInfo{
			source:    "system:PATH",
			isBundled: false,
		})
		if envValue(gotSystem, "NODE_OPTIONS") != "--openssl-legacy-provider" {
			t.Fatalf("expected NODE_OPTIONS preserved for system node, got: %v", gotSystem)
		}
	})
}

func TestResolveNodeBinary(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("shell-script fake node test runs on POSIX hosts")
	}
	archTag := runtimeArchTags()[0]
	platformDir := runtime.GOOS + "-" + archTag

	t.Run("env override wins and enforces version gate", func(t *testing.T) {
		rootDir := t.TempDir()
		envNode := filepath.Join(rootDir, "custom-node")
		createFakeNode(t, envNode, "v24.24.0")
		createFakeNode(t, filepath.Join(rootDir, "dev", "libs", "node"), "v24.24.0")

		t.Setenv("LOGCATAPULT_NODE", envNode)
		info, err := resolveNodeBinary(rootDir, 20, 0)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if info.path != envNode || info.source != "env:LOGCATAPULT_NODE" || info.version != "v24.24.0" || info.isBundled {
			t.Fatalf("unexpected nodeBinaryInfo: %+v", info)
		}

		createFakeNode(t, envNode, "v18.19.0")
		if _, err := resolveNodeBinary(rootDir, 20, 0); err == nil {
			t.Fatalf("expected version error for Node v18.19.0")
		}
	})

	t.Run("multi-arch directory has priority over flat libs directory", func(t *testing.T) {
		rootDir := t.TempDir()
		t.Setenv("LOGCATAPULT_NODE", "")
		archNode := filepath.Join(rootDir, "libs", platformDir, "node")
		flatDevNode := filepath.Join(rootDir, "dev", "libs", "node")
		createFakeNode(t, archNode, "v24.24.0")
		createFakeNode(t, flatDevNode, "v22.10.0")

		info, err := resolveNodeBinary(rootDir, 20, 0)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if info.path != archNode || info.source != "bundled:libs/"+platformDir || !info.isBundled {
			t.Fatalf("expected multi-arch node, got: %+v", info)
		}
	})

	t.Run("skips broken bundled node and falls back to next valid candidate", func(t *testing.T) {
		rootDir := t.TempDir()
		t.Setenv("LOGCATAPULT_NODE", "")
		brokenNode := filepath.Join(rootDir, "dev", "libs", platformDir, "node")
		validNode := filepath.Join(rootDir, "libs", "node")
		createTempFile(t, brokenNode, "not-a-valid-binary\n")
		createFakeNode(t, validNode, "v24.24.0")

		info, err := resolveNodeBinary(rootDir, 20, 0)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if info.path != validNode || info.source != "bundled:libs" || !info.isBundled {
			t.Fatalf("expected fallback to valid flat libs node, got: %+v", info)
		}
	})

	t.Run("rejects too-old system node via version gate", func(t *testing.T) {
		rootDir := t.TempDir()
		fakeBinDir := filepath.Join(rootDir, "fake-bin")
		createFakeNode(t, filepath.Join(fakeBinDir, "node"), "v16.20.2")

		t.Setenv("LOGCATAPULT_NODE", "")
		t.Setenv("PATH", fakeBinDir)

		_, err := resolveNodeBinary(rootDir, 20, 0)
		if err == nil {
			t.Fatalf("expected version gate rejection for system Node v16.20.2")
		}
		if !strings.Contains(err.Error(), "v16.20.2") || !strings.Contains(err.Error(), "v20.0.0") {
			t.Fatalf("expected clear version diagnostic, got: %v", err)
		}
	})
}

func TestResolveDefaultScript(t *testing.T) {
	t.Run("prefers dev/app/dist/index.mjs over index.js and compact layout", func(t *testing.T) {
		rootDir := t.TempDir()
		devMjs := filepath.Join(rootDir, "dev", "app", "dist", "index.mjs")
		devJs := filepath.Join(rootDir, "dev", "app", "dist", "index.js")
		compactMjs := filepath.Join(rootDir, "app", "dist", "index.mjs")
		createTempFile(t, devMjs, "")
		createTempFile(t, devJs, "")
		createTempFile(t, compactMjs, "")

		got, err := resolveDefaultScript(rootDir)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if got != devMjs {
			t.Fatalf("expected %s, got %s", devMjs, got)
		}
	})

	t.Run("falls back to dev/app/dist/index.js then app/dist/index.mjs then app/dist/index.js", func(t *testing.T) {
		rootDir := t.TempDir()
		compactJs := filepath.Join(rootDir, "app", "dist", "index.js")
		createTempFile(t, compactJs, "")

		got, err := resolveDefaultScript(rootDir)
		if err != nil || got != compactJs {
			t.Fatalf("expected %s, got %s (err=%v)", compactJs, got, err)
		}

		compactMjs := filepath.Join(rootDir, "app", "dist", "index.mjs")
		createTempFile(t, compactMjs, "")
		got, err = resolveDefaultScript(rootDir)
		if err != nil || got != compactMjs {
			t.Fatalf("expected %s, got %s (err=%v)", compactMjs, got, err)
		}

		devJs := filepath.Join(rootDir, "dev", "app", "dist", "index.js")
		createTempFile(t, devJs, "")
		got, err = resolveDefaultScript(rootDir)
		if err != nil || got != devJs {
			t.Fatalf("expected %s, got %s (err=%v)", devJs, got, err)
		}
	})

	t.Run("errors when no script exists", func(t *testing.T) {
		rootDir := t.TempDir()
		if _, err := resolveDefaultScript(rootDir); err == nil {
			t.Fatalf("expected error when no default script exists")
		}
	})
}
