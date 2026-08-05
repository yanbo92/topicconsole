package settingsbackup

import (
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"

	"github.com/yanbo92/topicconsole/internal/profile"
)

func TestRestoreCertificatesUsesGeneratedPrivatePathsForHostileIDs(t *testing.T) {
	root := filepath.Join(t.TempDir(), "certificates")
	connections := []Connection{
		{
			Profile: profile.Profile{
				ID:   "../../outside",
				Name: "Traversal",
				TLS: profile.TLSConfig{
					CACertPath:     "/untrusted/ca.pem",
					ClientCertPath: "/untrusted/client.pem",
					ClientKeyPath:  "/untrusted/client.key",
				},
			},
			CACertPEM:     "ca-data",
			ClientCertPEM: "client-cert-data",
			ClientKeyPEM:  "client-key-data",
		},
		{
			Profile:   profile.Profile{ID: filepath.Join(string(os.PathSeparator), "absolute", "profile"), Name: "Absolute"},
			CACertPEM: "second-ca-data",
		},
	}

	restored, err := RestoreCertificates(root, connections)
	if err != nil {
		t.Fatalf("RestoreCertificates() error = %v", err)
	}
	if len(restored.Profiles) != 2 || len(restored.directories) != 2 {
		t.Fatalf("restored = %#v", restored)
	}

	wantContents := map[string]string{
		"ca.pem":          "ca-data",
		"client-cert.pem": "client-cert-data",
		"client-key.pem":  "client-key-data",
	}
	for _, path := range []string{
		restored.Profiles[0].TLS.CACertPath,
		restored.Profiles[0].TLS.ClientCertPath,
		restored.Profiles[0].TLS.ClientKeyPath,
	} {
		assertPathWithin(t, root, path)
		content, readErr := os.ReadFile(path)
		if readErr != nil {
			t.Fatalf("ReadFile(%q) error = %v", path, readErr)
		}
		if string(content) != wantContents[filepath.Base(path)] {
			t.Fatalf("certificate %q = %q", path, content)
		}
		assertPrivateMode(t, path, 0o600)
	}
	assertPathWithin(t, root, restored.Profiles[1].TLS.CACertPath)
	for _, directory := range restored.directories {
		assertPathWithin(t, root, directory)
		assertPrivateMode(t, directory, 0o700)
		if strings.Contains(directory, connections[0].ID) || strings.Contains(directory, connections[1].ID) {
			t.Fatalf("generated directory contains imported ID: %q", directory)
		}
	}
}

func TestRestoreCertificatesWithoutMaterialClearsImportedPathsWithoutFilesystemMutation(t *testing.T) {
	root := filepath.Join(t.TempDir(), "certificates")
	restored, err := RestoreCertificates(root, []Connection{{
		Profile: profile.Profile{
			ID:   "conn-1",
			Name: "One",
			TLS: profile.TLSConfig{
				CACertPath:     "/untrusted/ca.pem",
				ClientCertPath: "/untrusted/client.pem",
				ClientKeyPath:  "/untrusted/client.key",
			},
		},
	}})
	if err != nil {
		t.Fatalf("RestoreCertificates() error = %v", err)
	}
	if len(restored.Profiles) != 1 {
		t.Fatalf("profiles = %#v", restored.Profiles)
	}
	tls := restored.Profiles[0].TLS
	if tls.CACertPath != "" || tls.ClientCertPath != "" || tls.ClientKeyPath != "" {
		t.Fatalf("imported certificate paths were retained: %#v", tls)
	}
	if _, err := os.Stat(root); !os.IsNotExist(err) {
		t.Fatalf("certificate root exists after empty restore: %v", err)
	}
}

func TestRestoreCertificatesCleansOwnedDirectoriesAfterWriteFailure(t *testing.T) {
	root := filepath.Join(t.TempDir(), "certificates")
	keepDirectory := filepath.Join(root, "pre-existing")
	if err := os.MkdirAll(keepDirectory, 0o700); err != nil {
		t.Fatalf("MkdirAll() error = %v", err)
	}
	keepPath := filepath.Join(keepDirectory, "keep.pem")
	if err := os.WriteFile(keepPath, []byte("keep"), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}

	ops := osCertificateFileOps
	writes := 0
	ops.writeFile = func(path string, data []byte, mode os.FileMode) error {
		writes++
		if writes == 2 {
			return errors.New("injected write failure")
		}
		return os.WriteFile(path, data, mode)
	}

	_, err := restoreCertificates(root, []Connection{{
		Profile:       profile.Profile{ID: "conn-1", Name: "One"},
		CACertPEM:     "ca-data",
		ClientCertPEM: "client-data",
	}}, ops)
	if err == nil || !strings.Contains(err.Error(), "injected write failure") {
		t.Fatalf("restoreCertificates() error = %v", err)
	}
	entries, readErr := os.ReadDir(root)
	if readErr != nil {
		t.Fatalf("ReadDir() error = %v", readErr)
	}
	if len(entries) != 1 || entries[0].Name() != "pre-existing" {
		t.Fatalf("certificate root entries after failure = %#v", entries)
	}
	if content, readErr := os.ReadFile(keepPath); readErr != nil || string(content) != "keep" {
		t.Fatalf("pre-existing certificate changed: content %q, error %v", content, readErr)
	}
}

func TestRestoredProfilesCleanupRemovesOnlyOwnedDirectories(t *testing.T) {
	root := filepath.Join(t.TempDir(), "certificates")
	keepDirectory := filepath.Join(root, "pre-existing")
	if err := os.MkdirAll(keepDirectory, 0o700); err != nil {
		t.Fatalf("MkdirAll() error = %v", err)
	}
	restored, err := RestoreCertificates(root, []Connection{{
		Profile:   profile.Profile{ID: "conn-1", Name: "One"},
		CACertPEM: "ca-data",
	}})
	if err != nil {
		t.Fatalf("RestoreCertificates() error = %v", err)
	}
	ownedDirectory := filepath.Dir(restored.Profiles[0].TLS.CACertPath)

	if err := restored.Cleanup(); err != nil {
		t.Fatalf("Cleanup() error = %v", err)
	}
	if _, err := os.Stat(ownedDirectory); !os.IsNotExist(err) {
		t.Fatalf("owned directory still exists after cleanup: %v", err)
	}
	if info, err := os.Stat(keepDirectory); err != nil || !info.IsDir() {
		t.Fatalf("pre-existing directory changed: info %#v, error %v", info, err)
	}
}

func TestRestoreCertificatesPropagatesRootCreationFailure(t *testing.T) {
	root := filepath.Join(t.TempDir(), "certificates")
	if err := os.WriteFile(root, []byte("not a directory"), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}

	_, err := RestoreCertificates(root, []Connection{{
		Profile:   profile.Profile{ID: "conn-1", Name: "One"},
		CACertPEM: "ca-data",
	}})
	if err == nil || !strings.Contains(err.Error(), "create certificate root") {
		t.Fatalf("RestoreCertificates() error = %v", err)
	}
}

func assertPathWithin(t *testing.T, root, path string) {
	t.Helper()
	relative, err := filepath.Rel(root, path)
	if err != nil {
		t.Fatalf("Rel(%q, %q) error = %v", root, path, err)
	}
	if relative == ".." || strings.HasPrefix(relative, ".."+string(os.PathSeparator)) || filepath.IsAbs(relative) {
		t.Fatalf("path %q escapes root %q", path, root)
	}
}

func assertPrivateMode(t *testing.T, path string, want os.FileMode) {
	t.Helper()
	if runtime.GOOS == "windows" {
		return
	}
	info, err := os.Stat(path)
	if err != nil {
		t.Fatalf("Stat(%q) error = %v", path, err)
	}
	if got := info.Mode().Perm(); got != want {
		t.Fatalf("mode for %q = %o, want %o", path, got, want)
	}
}
