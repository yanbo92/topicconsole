package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestConnectionsFilePathUsesCurrentDirectoryWhenPresent(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	exeDir := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)
	withExecutablePath(t, filepath.Join(exeDir, "pulsardesk.exe"))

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

func TestConnectionsFilePathUsesExecutableDirectoryWhenPresent(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	exeDir := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)
	withExecutablePath(t, filepath.Join(exeDir, "pulsardesk.exe"))

	exeConfigPath := filepath.Join(exeDir, ".pulsardesk.json")
	if err := os.WriteFile(exeConfigPath, []byte("{}"), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}

	got, err := ConnectionsFilePath()
	if err != nil {
		t.Fatalf("ConnectionsFilePath() error = %v", err)
	}
	if got != exeConfigPath {
		t.Fatalf("ConnectionsFilePath() = %q, want %q", got, exeConfigPath)
	}
}

func TestConnectionsFilePathFallsBackToHome(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	exeDir := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)
	withExecutablePath(t, filepath.Join(exeDir, "pulsardesk.exe"))

	want := filepath.Join(home, ".pulsardesk.json")
	got, err := ConnectionsFilePath()
	if err != nil {
		t.Fatalf("ConnectionsFilePath() error = %v", err)
	}
	if got != want {
		t.Fatalf("ConnectionsFilePath() = %q, want %q", got, want)
	}
}

func withExecutablePath(t *testing.T, path string) {
	t.Helper()
	previous := executablePath
	executablePath = func() (string, error) {
		return path, nil
	}
	t.Cleanup(func() {
		executablePath = previous
	})
}
