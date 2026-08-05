package main

import (
	"fmt"
	"os"
	"path/filepath"
)

type replaceMessageExportFunc func(string, string) error

func writeMessageExportAtomic(path string, data []byte, perm os.FileMode) error {
	return writeMessageExportAtomicWithReplace(path, data, perm, replaceMessageExportFile)
}

func writeMessageExportAtomicWithReplace(
	path string,
	data []byte,
	perm os.FileMode,
	replace replaceMessageExportFunc,
) error {
	tmp, err := os.CreateTemp(filepath.Dir(path), ".topicconsole-export-*.tmp")
	if err != nil {
		return fmt.Errorf("create temporary export file: %w", err)
	}
	tmpPath := tmp.Name()
	defer os.Remove(tmpPath)
	defer tmp.Close()

	if err := tmp.Chmod(perm); err != nil {
		return fmt.Errorf("set temporary export permissions: %w", err)
	}
	if _, err := tmp.Write(data); err != nil {
		return fmt.Errorf("write temporary export file: %w", err)
	}
	if err := tmp.Sync(); err != nil {
		return fmt.Errorf("sync temporary export file: %w", err)
	}
	if err := tmp.Close(); err != nil {
		return fmt.Errorf("close temporary export file: %w", err)
	}
	if err := replace(tmpPath, path); err != nil {
		return fmt.Errorf("replace message export: %w", err)
	}
	return nil
}
