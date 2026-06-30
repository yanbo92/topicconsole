package discovery

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

func TestMoveSchemaDirFallsBackToCopyWhenRenameFails(t *testing.T) {
	previousRename := renameSchemaDir
	renameSchemaDir = func(_, _ string) error {
		return errors.New("cross-device rename")
	}
	t.Cleanup(func() {
		renameSchemaDir = previousRename
	})

	root := t.TempDir()
	tempDir := filepath.Join(root, "temp")
	finalDir := filepath.Join(root, "final")
	nestedFile := filepath.Join(tempDir, "nested", "message.avro")
	if err := os.MkdirAll(filepath.Dir(nestedFile), 0o700); err != nil {
		t.Fatalf("MkdirAll() error = %v", err)
	}
	if err := os.WriteFile(nestedFile, []byte(testSchema), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}

	if err := moveSchemaDir(tempDir, finalDir); err != nil {
		t.Fatalf("moveSchemaDir() error = %v", err)
	}

	got, err := os.ReadFile(filepath.Join(finalDir, "nested", "message.avro"))
	if err != nil {
		t.Fatalf("ReadFile() error = %v", err)
	}
	if string(got) != testSchema {
		t.Fatalf("copied schema = %q, want %q", got, testSchema)
	}
	if _, err := os.Stat(tempDir); !os.IsNotExist(err) {
		t.Fatalf("temp dir still exists or stat failed: %v", err)
	}
}
