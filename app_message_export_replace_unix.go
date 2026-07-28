//go:build !windows

package main

import "os"

func replaceMessageExportFile(from, to string) error {
	return os.Rename(from, to)
}
