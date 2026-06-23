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

// ConnectionsFilePath returns the path to .pulsardesk.json.
func ConnectionsFilePath() (string, error) {
	dir, err := Dir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, ".pulsardesk.json"), nil
}

// PluginsFilePath returns the path to plugins.json.
func PluginsFilePath() (string, error) {
	dir, err := Dir()
	if err != nil {
		return "", err
	}
	return filepath.Join(dir, "plugins.json"), nil
}
