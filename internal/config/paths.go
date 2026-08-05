package config

import (
	"fmt"
	"os"
	"path/filepath"
)

var executablePath = os.Executable

// Dir returns the app config directory, creating it if needed.
// macOS: ~/Library/Application Support/topicconsole
// Windows: %AppData%\topicconsole
// Linux: ~/.config/topicconsole
func Dir() (string, error) {
	base, err := os.UserConfigDir()
	if err != nil {
		return "", fmt.Errorf("user config dir: %w", err)
	}
	dir := filepath.Join(base, "topicconsole")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", fmt.Errorf("create config dir: %w", err)
	}
	return dir, nil
}

// ConnectionsFilePath returns the path to the connection config file.
// If the current working directory already has .topicconsole.json, use it for
// both reads and writes. Otherwise use the executable directory when it has the
// file, then fall back to $HOME/.topicconsole.json.
func ConnectionsFilePath() (string, error) {
	return localFirstHomeFallbackPath(".topicconsole.json")
}

func localFirstHomeFallbackPath(filename string) (string, error) {
	seen := map[string]bool{}
	checkPath := func(path string) (string, bool, error) {
		path = filepath.Clean(path)
		if seen[path] {
			return "", false, nil
		}
		seen[path] = true
		info, err := os.Stat(path)
		if err == nil {
			if info.IsDir() {
				return "", false, fmt.Errorf("local config is a directory: %s", path)
			}
			return path, true, nil
		}
		if !os.IsNotExist(err) {
			return "", false, fmt.Errorf("stat local config: %w", err)
		}
		return "", false, nil
	}

	wd, err := os.Getwd()
	if err != nil {
		return "", fmt.Errorf("working dir: %w", err)
	}
	if path, ok, err := checkPath(filepath.Join(wd, filename)); ok || err != nil {
		return path, err
	}

	if exe, err := executablePath(); err == nil {
		if path, ok, err := checkPath(filepath.Join(filepath.Dir(exe), filename)); ok || err != nil {
			return path, err
		}
	}

	home, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("user home dir: %w", err)
	}
	return filepath.Join(home, filename), nil
}
