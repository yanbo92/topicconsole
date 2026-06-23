package config

import (
	"fmt"
	"os"
	"path/filepath"
)

// Dir returns the app config directory, creating it if needed.
// macOS: ~/Library/Application Support/pulsardesk
// Windows: %AppData%\pulsardesk
// Linux: ~/.config/pulsardesk
func Dir() (string, error) {
	base, err := os.UserConfigDir()
	if err != nil {
		return "", fmt.Errorf("user config dir: %w", err)
	}
	dir := filepath.Join(base, "pulsardesk")
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return "", fmt.Errorf("create config dir: %w", err)
	}
	return dir, nil
}

// ConnectionsFilePath returns the path to the connection config file.
// If the current working directory already has .pulsardesk.json, use it for
// both reads and writes. Otherwise fall back to $HOME/.pulsardesk.json.
func ConnectionsFilePath() (string, error) {
	return localFirstHomeFallbackPath(".pulsardesk.json")
}

func localFirstHomeFallbackPath(filename string) (string, error) {
	wd, err := os.Getwd()
	if err != nil {
		return "", fmt.Errorf("working dir: %w", err)
	}
	localPath := filepath.Join(wd, filename)
	if info, err := os.Stat(localPath); err == nil {
		if info.IsDir() {
			return "", fmt.Errorf("local config is a directory: %s", localPath)
		}
		return localPath, nil
	} else if !os.IsNotExist(err) {
		return "", fmt.Errorf("stat local config: %w", err)
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", fmt.Errorf("user home dir: %w", err)
	}
	return filepath.Join(home, filename), nil
}

// PluginsFilePath returns the path to the plugin config file.
// If the current working directory already has .pulsardesk.plugins.json, use it
// for both reads and writes. Otherwise fall back to $HOME/.pulsardesk.plugins.json.
func PluginsFilePath() (string, error) {
	return localFirstHomeFallbackPath(".pulsardesk.plugins.json")
}
