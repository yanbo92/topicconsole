package discovery

import (
	"archive/tar"
	"bytes"
	"fmt"
	"io"
	"io/fs"
	"os"
	"path/filepath"
	"regexp"
	"strings"

	"github.com/yanbo92/topicconsole/internal/schema"
)

var renameSchemaDir = os.Rename

func extractTar(data []byte, targetDir string) error {
	if err := os.MkdirAll(targetDir, 0o700); err != nil {
		return fmt.Errorf("create schema dir: %w", err)
	}
	tr := tar.NewReader(bytes.NewReader(data))
	for {
		header, err := tr.Next()
		if err == io.EOF {
			return nil
		}
		if err != nil {
			return fmt.Errorf("read tar: %w", err)
		}
		name := filepath.Clean(header.Name)
		if name == "." || strings.HasPrefix(name, "..") || filepath.IsAbs(name) {
			return fmt.Errorf("unsafe tar path %q", header.Name)
		}
		path := filepath.Join(targetDir, name)
		if !strings.HasPrefix(path, filepath.Clean(targetDir)+string(os.PathSeparator)) && path != filepath.Clean(targetDir) {
			return fmt.Errorf("unsafe tar target %q", header.Name)
		}
		switch header.Typeflag {
		case tar.TypeDir:
			if err := os.MkdirAll(path, 0o700); err != nil {
				return fmt.Errorf("create tar dir: %w", err)
			}
		case tar.TypeReg:
			if err := os.MkdirAll(filepath.Dir(path), 0o700); err != nil {
				return fmt.Errorf("create tar parent: %w", err)
			}
			f, err := os.OpenFile(path, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o600)
			if err != nil {
				return fmt.Errorf("create tar file: %w", err)
			}
			if _, err := io.Copy(f, tr); err != nil {
				_ = f.Close()
				return fmt.Errorf("write tar file: %w", err)
			}
			if err := f.Close(); err != nil {
				return fmt.Errorf("close tar file: %w", err)
			}
		case tar.TypeSymlink, tar.TypeLink:
			return fmt.Errorf("tar links are not allowed: %q", header.Name)
		default:
			// Ignore non-file entries such as pax headers.
		}
	}
}

func buildSchemaMappings(files []string, out SchemaMappingsOutput, schemaDir string, codec *schema.Codec) ([]SchemaMapInfo, []string, error) {
	re, err := regexp.Compile(out.FilenameRegex)
	if err != nil {
		return nil, nil, fmt.Errorf("compile schema filename regex: %w", err)
	}
	var mappings []SchemaMapInfo
	var warnings []string
	for _, file := range files {
		base := filepath.Base(file)
		match := re.FindStringSubmatchIndex(base)
		if match == nil {
			warnings = append(warnings, fmt.Sprintf("schema file %s did not match mapping rule", base))
			continue
		}
		topic := string(re.ExpandString(nil, out.TopicPattern, base, match))
		path := filepath.Join(schemaDir, base)
		if err := codec.Validate(path); err != nil {
			return nil, nil, fmt.Errorf("validate schema %s: %w", base, err)
		}
		mappings = append(mappings, SchemaMapInfo{
			Filename:     base,
			TopicPattern: topic,
			SchemaPath:   path,
		})
	}
	return mappings, warnings, nil
}

func moveSchemaDir(tempDir, finalDir string) error {
	if tempDir == "" {
		return nil
	}
	if err := os.RemoveAll(finalDir); err != nil {
		return fmt.Errorf("replace schema dir: %w", err)
	}
	if err := os.MkdirAll(filepath.Dir(finalDir), 0o700); err != nil {
		return fmt.Errorf("create schema parent: %w", err)
	}
	if err := renameSchemaDir(tempDir, finalDir); err != nil {
		if copyErr := copySchemaDir(tempDir, finalDir); copyErr != nil {
			return fmt.Errorf("move schema dir: rename failed: %w; copy fallback failed: %v", err, copyErr)
		}
		if removeErr := os.RemoveAll(tempDir); removeErr != nil {
			return fmt.Errorf("cleanup moved schema temp dir: %w", removeErr)
		}
	}
	return nil
}

func copySchemaDir(srcDir, dstDir string) error {
	srcDir = filepath.Clean(srcDir)
	dstDir = filepath.Clean(dstDir)
	return filepath.WalkDir(srcDir, func(path string, entry fs.DirEntry, err error) error {
		if err != nil {
			return err
		}
		rel, err := filepath.Rel(srcDir, path)
		if err != nil {
			return err
		}
		target := filepath.Join(dstDir, rel)
		if entry.IsDir() {
			return os.MkdirAll(target, 0o700)
		}
		info, err := entry.Info()
		if err != nil {
			return err
		}
		if !info.Mode().IsRegular() {
			return fmt.Errorf("unsupported schema file type: %s", path)
		}
		return copySchemaFile(path, target, info.Mode().Perm())
	})
}

func copySchemaFile(srcPath, dstPath string, perm fs.FileMode) error {
	if err := os.MkdirAll(filepath.Dir(dstPath), 0o700); err != nil {
		return err
	}
	src, err := os.Open(srcPath)
	if err != nil {
		return err
	}
	defer src.Close()

	dst, err := os.OpenFile(dstPath, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, perm)
	if err != nil {
		return err
	}
	if _, err := io.Copy(dst, src); err != nil {
		_ = dst.Close()
		return err
	}
	return dst.Close()
}
