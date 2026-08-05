package settingsbackup

import (
	"errors"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"strings"

	"github.com/yanbo92/topicconsole/internal/profile"
)

const certificateDirectoryPattern = "import-*"

type certificateFileOps struct {
	mkdirAll  func(string, fs.FileMode) error
	mkdirTemp func(string, string) (string, error)
	writeFile func(string, []byte, fs.FileMode) error
	removeAll func(string) error
}

var osCertificateFileOps = certificateFileOps{
	mkdirAll:  os.MkdirAll,
	mkdirTemp: os.MkdirTemp,
	writeFile: os.WriteFile,
	removeAll: os.RemoveAll,
}

// RestoredProfiles contains profiles with application-owned certificate paths.
// Cleanup removes only directories created while producing this result.
type RestoredProfiles struct {
	Profiles    []profile.Profile
	directories []string
	removeAll   func(string) error
}

// HasEmbeddedCertificates reports whether any connection contains certificate material.
func HasEmbeddedCertificates(connections []Connection) bool {
	for _, connection := range connections {
		if connection.CACertPEM != "" || connection.ClientCertPEM != "" || connection.ClientKeyPEM != "" {
			return true
		}
	}
	return false
}

// RestoreCertificates writes embedded certificate material below certificateRoot.
// Imported profile IDs, names, and certificate paths never participate in path construction.
func RestoreCertificates(certificateRoot string, connections []Connection) (RestoredProfiles, error) {
	return restoreCertificates(certificateRoot, connections, osCertificateFileOps)
}

func restoreCertificates(
	certificateRoot string,
	connections []Connection,
	ops certificateFileOps,
) (RestoredProfiles, error) {
	result := RestoredProfiles{
		Profiles:  make([]profile.Profile, 0, len(connections)),
		removeAll: ops.removeAll,
	}
	if HasEmbeddedCertificates(connections) {
		if strings.TrimSpace(certificateRoot) == "" {
			return RestoredProfiles{}, fmt.Errorf("certificate root is required")
		}
		var err error
		certificateRoot, err = filepath.Abs(certificateRoot)
		if err != nil {
			return RestoredProfiles{}, fmt.Errorf("resolve certificate root: %w", err)
		}
		if err := ops.mkdirAll(certificateRoot, 0o700); err != nil {
			return RestoredProfiles{}, fmt.Errorf("create certificate root: %w", err)
		}
	}

	for _, connection := range connections {
		p := connection.Profile
		p.TLS.CACertPath = ""
		p.TLS.ClientCertPath = ""
		p.TLS.ClientKeyPath = ""

		if connection.CACertPEM == "" && connection.ClientCertPEM == "" && connection.ClientKeyPEM == "" {
			result.Profiles = append(result.Profiles, p)
			continue
		}

		directory, err := ops.mkdirTemp(certificateRoot, certificateDirectoryPattern)
		if err != nil {
			return RestoredProfiles{}, result.cleanupAfter(fmt.Errorf("create certificate directory: %w", err))
		}
		result.directories = append(result.directories, directory)

		files := []struct {
			name    string
			content string
			path    *string
		}{
			{name: "ca.pem", content: connection.CACertPEM, path: &p.TLS.CACertPath},
			{name: "client-cert.pem", content: connection.ClientCertPEM, path: &p.TLS.ClientCertPath},
			{name: "client-key.pem", content: connection.ClientKeyPEM, path: &p.TLS.ClientKeyPath},
		}
		for _, file := range files {
			if file.content == "" {
				continue
			}
			path := filepath.Join(directory, file.name)
			if err := ops.writeFile(path, []byte(file.content), 0o600); err != nil {
				return RestoredProfiles{}, result.cleanupAfter(fmt.Errorf("write certificate %q: %w", file.name, err))
			}
			*file.path = path
		}
		result.Profiles = append(result.Profiles, p)
	}

	return result, nil
}

// Cleanup removes only certificate directories created for this result.
func (r *RestoredProfiles) Cleanup() error {
	if r == nil || len(r.directories) == 0 {
		return nil
	}
	removeAll := r.removeAll
	if removeAll == nil {
		removeAll = os.RemoveAll
	}

	var cleanupErrors []error
	remaining := make([]string, 0, len(r.directories))
	for i := len(r.directories) - 1; i >= 0; i-- {
		directory := r.directories[i]
		if err := removeAll(directory); err != nil {
			cleanupErrors = append(cleanupErrors, fmt.Errorf("remove certificate directory %q: %w", directory, err))
			remaining = append(remaining, directory)
		}
	}
	r.directories = remaining
	return errors.Join(cleanupErrors...)
}

func (r *RestoredProfiles) cleanupAfter(primary error) error {
	if cleanupErr := r.Cleanup(); cleanupErr != nil {
		return fmt.Errorf("%w; cleanup certificates: %v", primary, cleanupErr)
	}
	return primary
}
