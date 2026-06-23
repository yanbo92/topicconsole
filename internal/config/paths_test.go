package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestConnectionsFilePathUsesCurrentDirectoryWhenPresent(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)

	localPath := filepath.Join(wd, ".pulsardesk.json")
	if err := os.WriteFile(localPath, []byte("{}"), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}

	got, err := ConnectionsFilePath()
	if err != nil {
		t.Fatalf("ConnectionsFilePath() error = %v", err)
	}
	if got != localPath {
		t.Fatalf("ConnectionsFilePath() = %q, want %q", got, localPath)
	}
}

func TestConnectionsFilePathFallsBackToHome(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)

	want := filepath.Join(home, ".pulsardesk.json")
	got, err := ConnectionsFilePath()
	if err != nil {
		t.Fatalf("ConnectionsFilePath() error = %v", err)
	}
	if got != want {
		t.Fatalf("ConnectionsFilePath() = %q, want %q", got, want)
	}
}

func TestPluginsFilePathUsesCurrentDirectoryWhenPresent(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)

	localPath := filepath.Join(wd, ".pulsardesk.plugins.json")
	if err := os.WriteFile(localPath, []byte("[]"), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}

	got, err := PluginsFilePath()
	if err != nil {
		t.Fatalf("PluginsFilePath() error = %v", err)
	}
	if got != localPath {
		t.Fatalf("PluginsFilePath() = %q, want %q", got, localPath)
	}
}

func TestPluginsFilePathFallsBackToHome(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)

	want := filepath.Join(home, ".pulsardesk.plugins.json")
	got, err := PluginsFilePath()
	if err != nil {
		t.Fatalf("PluginsFilePath() error = %v", err)
	}
	if got != want {
		t.Fatalf("PluginsFilePath() = %q, want %q", got, want)
	}
}
