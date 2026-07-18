//go:build !windows

package discovery

import "os"

func atomicReplaceConnectorSource(from, to string) error {
	return os.Rename(from, to)
}
