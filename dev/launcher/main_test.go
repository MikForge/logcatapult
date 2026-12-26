package main

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func createTempFile(t *testing.T, targetPath string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(targetPath), 0o755); err != nil {
		t.Fatalf("failed to create parent directory: %v", err)
	}
	if err := os.WriteFile(targetPath, []byte("#!/bin/sh\n"), 0o755); err != nil {
		t.Fatalf("failed to write temp file: %v", err)
	}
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

func TestResolveNodeBinary(t *testing.T) {
	nodeName := "node"
	if runtime.GOOS == "windows" {
		nodeName = "node.exe"
	}

	t.Run("env override wins", func(t *testing.T) {
		rootDir := t.TempDir()
		envNode := filepath.Join(rootDir, "custom-node")
		createTempFile(t, envNode)
		createTempFile(t, filepath.Join(rootDir, "dev", "libs", nodeName))

		t.Setenv("LOGCATAPULT_NODE", envNode)
		info, err := resolveNodeBinary(rootDir)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if info.path != envNode || info.source != "env:LOGCATAPULT_NODE" {
			t.Fatalf("unexpected nodeBinaryInfo: %+v", info)
		}
	})

	t.Run("invalid env override returns error", func(t *testing.T) {
		rootDir := t.TempDir()
		t.Setenv("LOGCATAPULT_NODE", filepath.Join(rootDir, "does-not-exist"))
		if _, err := resolveNodeBinary(rootDir); err == nil {
			t.Fatalf("expected error when LOGCATAPULT_NODE does not exist")
		}
	})

	t.Run("dev/libs has higher priority than libs", func(t *testing.T) {
		rootDir := t.TempDir()
		t.Setenv("LOGCATAPULT_NODE", "")
		devLibsNode := filepath.Join(rootDir, "dev", "libs", nodeName)
		libsNode := filepath.Join(rootDir, "libs", nodeName)
		createTempFile(t, devLibsNode)
		createTempFile(t, libsNode)

		info, err := resolveNodeBinary(rootDir)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if info.path != devLibsNode || info.source != "bundled:dev/libs" {
			t.Fatalf("unexpected nodeBinaryInfo: %+v", info)
		}
	})

	t.Run("falls back to libs layout", func(t *testing.T) {
		rootDir := t.TempDir()
		t.Setenv("LOGCATAPULT_NODE", "")
		libsNode := filepath.Join(rootDir, "libs", nodeName)
		createTempFile(t, libsNode)

		info, err := resolveNodeBinary(rootDir)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if info.path != libsNode || info.source != "bundled:libs" {
			t.Fatalf("unexpected nodeBinaryInfo: %+v", info)
		}
	})
}

func TestResolveDefaultScript(t *testing.T) {
	t.Run("prefers dev/app/dist/index.js", func(t *testing.T) {
		rootDir := t.TempDir()
		devScript := filepath.Join(rootDir, "dev", "app", "dist", "index.js")
		distScript := filepath.Join(rootDir, "app", "dist", "index.js")
		createTempFile(t, devScript)
		createTempFile(t, distScript)

		got, err := resolveDefaultScript(rootDir)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if got != devScript {
			t.Fatalf("expected %s, got %s", devScript, got)
		}
	})

	t.Run("falls back to app/dist/index.js", func(t *testing.T) {
		rootDir := t.TempDir()
		distScript := filepath.Join(rootDir, "app", "dist", "index.js")
		createTempFile(t, distScript)

		got, err := resolveDefaultScript(rootDir)
		if err != nil {
			t.Fatalf("unexpected error: %v", err)
		}
		if got != distScript {
			t.Fatalf("expected %s, got %s", distScript, got)
		}
	})

	t.Run("errors when no script exists", func(t *testing.T) {
		rootDir := t.TempDir()
		if _, err := resolveDefaultScript(rootDir); err == nil {
			t.Fatalf("expected error when no default script exists")
		}
	})
}
