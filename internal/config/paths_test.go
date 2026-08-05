package config

import (
	"os"
	"path/filepath"
	"testing"
)

func TestDirUsesTopicConsoleDirectoryAndLeavesLegacyDataUntouched(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	t.Setenv("XDG_CONFIG_HOME", filepath.Join(home, ".config"))
	t.Setenv("APPDATA", filepath.Join(home, "AppData", "Roaming"))

	base, err := os.UserConfigDir()
	if err != nil {
		t.Fatalf("UserConfigDir() error = %v", err)
	}
	legacyDir := filepath.Join(base, "pulsardesk")
	if err := os.MkdirAll(legacyDir, 0o755); err != nil {
		t.Fatalf("MkdirAll() error = %v", err)
	}
	legacyMarker := filepath.Join(legacyDir, "marker")
	if err := os.WriteFile(legacyMarker, []byte("legacy"), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}

	got, err := Dir()
	if err != nil {
		t.Fatalf("Dir() error = %v", err)
	}
	want := filepath.Join(base, "topicconsole")
	if got != want {
		t.Fatalf("Dir() = %q, want %q", got, want)
	}
	if info, err := os.Stat(got); err != nil || !info.IsDir() {
		t.Fatalf("new config directory missing: info=%v err=%v", info, err)
	}
	if content, err := os.ReadFile(legacyMarker); err != nil || string(content) != "legacy" {
		t.Fatalf("legacy data changed: content=%q err=%v", content, err)
	}
}

func TestConnectionsFilePathUsesCurrentDirectoryWhenPresent(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	exeDir := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)
	withExecutablePath(t, filepath.Join(exeDir, "topicconsole.exe"))

	localPath := filepath.Join(wd, ".topicconsole.json")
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
	withExecutablePath(t, filepath.Join(exeDir, "topicconsole.exe"))

	exeConfigPath := filepath.Join(exeDir, ".topicconsole.json")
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
	withExecutablePath(t, filepath.Join(exeDir, "topicconsole.exe"))

	want := filepath.Join(home, ".topicconsole.json")
	got, err := ConnectionsFilePath()
	if err != nil {
		t.Fatalf("ConnectionsFilePath() error = %v", err)
	}
	if got != want {
		t.Fatalf("ConnectionsFilePath() = %q, want %q", got, want)
	}
}

func TestConnectionsFilePathIgnoresLegacyFiles(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	exeDir := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)
	withExecutablePath(t, filepath.Join(exeDir, "topicconsole.exe"))

	legacyPaths := []string{
		filepath.Join(wd, ".pulsardesk.json"),
		filepath.Join(exeDir, ".pulsardesk.json"),
		filepath.Join(home, ".pulsardesk.json"),
	}
	for _, path := range legacyPaths {
		if err := os.WriteFile(path, []byte("legacy"), 0o600); err != nil {
			t.Fatalf("WriteFile(%q) error = %v", path, err)
		}
	}

	want := filepath.Join(home, ".topicconsole.json")
	got, err := ConnectionsFilePath()
	if err != nil {
		t.Fatalf("ConnectionsFilePath() error = %v", err)
	}
	if got != want {
		t.Fatalf("ConnectionsFilePath() = %q, want %q", got, want)
	}
	for _, path := range legacyPaths {
		content, err := os.ReadFile(path)
		if err != nil || string(content) != "legacy" {
			t.Fatalf("legacy config changed at %q: content=%q err=%v", path, content, err)
		}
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
