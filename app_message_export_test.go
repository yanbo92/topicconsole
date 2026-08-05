package main

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

func TestSaveMessageExportWritesSelectedFile(t *testing.T) {
	tests := []struct {
		name        string
		format      string
		content     string
		existing    bool
		wantPattern string
		wantFilter  runtime.FileFilter
	}{
		{
			name:        "jsonl",
			format:      "jsonl",
			content:     "{\"value\":\"hello\"}\n",
			wantPattern: `^orders-partition-0-[0-9]+\.jsonl$`,
			wantFilter:  runtime.FileFilter{DisplayName: "JSONL Files", Pattern: "*.jsonl"},
		},
		{
			name:        "csv",
			format:      "csv",
			content:     "partition,value\n0,hello",
			existing:    true,
			wantPattern: `^orders-partition-0-[0-9]+\.csv$`,
			wantFilter:  runtime.FileFilter{DisplayName: "CSV Files", Pattern: "*.csv"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			destination := filepath.Join(t.TempDir(), "export."+tt.format)
			if tt.existing {
				if err := os.WriteFile(destination, []byte("old content"), 0o644); err != nil {
					t.Fatalf("write existing export: %v", err)
				}
			}
			choosePath := func(_ context.Context, options runtime.SaveDialogOptions) (string, error) {
				if options.Title != "Save Message Export" {
					t.Fatalf("dialog title = %q, want %q", options.Title, "Save Message Export")
				}
				if matched, err := regexp.MatchString(tt.wantPattern, options.DefaultFilename); err != nil || !matched {
					t.Fatalf("default filename = %q, want pattern %q", options.DefaultFilename, tt.wantPattern)
				}
				if len(options.Filters) != 1 || options.Filters[0] != tt.wantFilter {
					t.Fatalf("dialog filters = %#v, want %#v", options.Filters, []runtime.FileFilter{tt.wantFilter})
				}
				return destination, nil
			}

			saved, err := saveMessageExport(
				context.Background(),
				"persistent://public/default/orders-partition-0",
				tt.format,
				tt.content,
				choosePath,
				writeMessageExportAtomic,
			)
			if err != nil {
				t.Fatalf("saveMessageExport() error = %v", err)
			}
			if !saved {
				t.Fatal("saveMessageExport() saved = false, want true")
			}

			got, err := os.ReadFile(destination)
			if err != nil {
				t.Fatalf("ReadFile() error = %v", err)
			}
			if string(got) != tt.content {
				t.Fatalf("saved content = %q, want %q", string(got), tt.content)
			}
			info, err := os.Stat(destination)
			if err != nil {
				t.Fatalf("Stat() error = %v", err)
			}
			if gotPerm := info.Mode().Perm(); gotPerm != 0o600 {
				t.Fatalf("saved permissions = %o, want 600", gotPerm)
			}
		})
	}
}

func TestWriteMessageExportAtomicReplaceFailurePreservesDestination(t *testing.T) {
	directory := t.TempDir()
	destination := filepath.Join(directory, "export.csv")
	if err := os.WriteFile(destination, []byte("known good"), 0o644); err != nil {
		t.Fatalf("write existing export: %v", err)
	}
	if err := os.Chmod(destination, 0o644); err != nil {
		t.Fatalf("set existing export permissions: %v", err)
	}
	wantErr := errors.New("replace unavailable")

	err := writeMessageExportAtomicWithReplace(
		destination,
		[]byte("new content"),
		0o600,
		func(string, string) error { return wantErr },
	)
	if !errors.Is(err, wantErr) {
		t.Fatalf("writeMessageExportAtomicWithReplace() error = %v, want wrapped %v", err, wantErr)
	}
	content, readErr := os.ReadFile(destination)
	if readErr != nil {
		t.Fatalf("read preserved export: %v", readErr)
	}
	if string(content) != "known good" {
		t.Fatalf("destination content = %q, want preserved content", content)
	}
	info, statErr := os.Stat(destination)
	if statErr != nil {
		t.Fatalf("stat preserved export: %v", statErr)
	}
	if gotPerm := info.Mode().Perm(); gotPerm != 0o644 {
		t.Fatalf("preserved permissions = %o, want 644", gotPerm)
	}
	entries, readDirErr := os.ReadDir(directory)
	if readDirErr != nil {
		t.Fatalf("read export directory: %v", readDirErr)
	}
	if len(entries) != 1 || entries[0].Name() != filepath.Base(destination) {
		t.Fatalf("export directory entries = %#v, want only destination", entries)
	}
}

func TestSaveMessageExportCancelDoesNotWrite(t *testing.T) {
	writeCalled := false
	saved, err := saveMessageExport(
		context.Background(),
		"persistent://public/default/orders",
		"jsonl",
		"{}\n",
		func(context.Context, runtime.SaveDialogOptions) (string, error) { return "", nil },
		func(string, []byte, os.FileMode) error {
			writeCalled = true
			return nil
		},
	)
	if err != nil {
		t.Fatalf("saveMessageExport() error = %v", err)
	}
	if saved {
		t.Fatal("saveMessageExport() saved = true, want false")
	}
	if writeCalled {
		t.Fatal("write function called after dialog cancellation")
	}
}

func TestSaveMessageExportRejectsInvalidFormatBeforeDialog(t *testing.T) {
	dialogCalled := false
	_, err := saveMessageExport(
		context.Background(),
		"persistent://public/default/orders",
		"xml",
		"<messages />",
		func(context.Context, runtime.SaveDialogOptions) (string, error) {
			dialogCalled = true
			return "", nil
		},
		os.WriteFile,
	)
	if err == nil || !strings.Contains(err.Error(), "unsupported message export format") {
		t.Fatalf("saveMessageExport() error = %v, want unsupported format error", err)
	}
	if dialogCalled {
		t.Fatal("dialog opened for invalid export format")
	}
}

func TestSaveMessageExportReturnsDialogError(t *testing.T) {
	wantErr := errors.New("dialog unavailable")
	_, err := saveMessageExport(
		context.Background(),
		"persistent://public/default/orders",
		"jsonl",
		"{}\n",
		func(context.Context, runtime.SaveDialogOptions) (string, error) { return "", wantErr },
		os.WriteFile,
	)
	if !errors.Is(err, wantErr) {
		t.Fatalf("saveMessageExport() error = %v, want wrapped %v", err, wantErr)
	}
}

func TestSaveMessageExportReturnsWriteError(t *testing.T) {
	wantErr := errors.New("disk full")
	saved, err := saveMessageExport(
		context.Background(),
		"persistent://public/default/orders",
		"csv",
		"partition,value",
		func(context.Context, runtime.SaveDialogOptions) (string, error) { return "export.csv", nil },
		func(string, []byte, os.FileMode) error { return wantErr },
	)
	if saved {
		t.Fatal("saveMessageExport() saved = true, want false")
	}
	if !errors.Is(err, wantErr) {
		t.Fatalf("saveMessageExport() error = %v, want wrapped %v", err, wantErr)
	}
}

func TestSaveMessageExportSanitizesSuggestedFilename(t *testing.T) {
	base := messageExportBaseName(`persistent://public/default/<bad>:name*?`)
	if base != "-bad--name--" {
		t.Fatalf("messageExportBaseName() = %q, want %q", base, "-bad--name--")
	}
}

func TestSaveMessageExportFilesWritesOneFilePerMessage(t *testing.T) {
	parentDirectory := t.TempDir()
	files := []MessageExportFile{
		{Filename: "000001-partition-0-ledger-1-entry-2-batch-none.json", Content: "{\n  \"value\": \"one\"\n}"},
		{Filename: "000002-partition-1-ledger-3-entry-4-batch-0.json", Content: "{\n  \"value\": \"two\"\n}"},
	}

	saved, err := saveMessageExportFiles(
		context.Background(),
		"persistent://public/default/orders",
		files,
		func(_ context.Context, options runtime.OpenDialogOptions) (string, error) {
			if options.Title != "Select Message Export Folder" {
				t.Fatalf("dialog title = %q, want %q", options.Title, "Select Message Export Folder")
			}
			if !options.CanCreateDirectories {
				t.Fatal("dialog CanCreateDirectories = false, want true")
			}
			return parentDirectory, nil
		},
		os.WriteFile,
	)
	if err != nil {
		t.Fatalf("saveMessageExportFiles() error = %v", err)
	}
	if !saved {
		t.Fatal("saveMessageExportFiles() saved = false, want true")
	}

	exportDirectory := onlyChildDirectory(t, parentDirectory)
	if matched, err := regexp.MatchString(`^orders-[0-9]+$`, filepath.Base(exportDirectory)); err != nil || !matched {
		t.Fatalf("export directory = %q, want topic-timestamp name", exportDirectory)
	}
	info, err := os.Stat(exportDirectory)
	if err != nil {
		t.Fatalf("Stat() export directory error = %v", err)
	}
	if gotPerm := info.Mode().Perm(); gotPerm != 0o700 {
		t.Fatalf("export directory permissions = %o, want 700", gotPerm)
	}

	for _, file := range files {
		path := filepath.Join(exportDirectory, file.Filename)
		got, err := os.ReadFile(path)
		if err != nil {
			t.Fatalf("ReadFile(%q) error = %v", file.Filename, err)
		}
		if string(got) != file.Content {
			t.Fatalf("saved content for %q = %q, want %q", file.Filename, string(got), file.Content)
		}
		info, err := os.Stat(path)
		if err != nil {
			t.Fatalf("Stat(%q) error = %v", file.Filename, err)
		}
		if gotPerm := info.Mode().Perm(); gotPerm != 0o600 {
			t.Fatalf("saved permissions for %q = %o, want 600", file.Filename, gotPerm)
		}
	}
}

func TestSaveMessageExportFilesCancelDoesNotCreateDirectory(t *testing.T) {
	parentDirectory := t.TempDir()
	writeCalled := false
	saved, err := saveMessageExportFiles(
		context.Background(),
		"persistent://public/default/orders",
		[]MessageExportFile{{Filename: "message.json", Content: "{}"}},
		func(context.Context, runtime.OpenDialogOptions) (string, error) { return "", nil },
		func(string, []byte, os.FileMode) error {
			writeCalled = true
			return nil
		},
	)
	if err != nil {
		t.Fatalf("saveMessageExportFiles() error = %v", err)
	}
	if saved {
		t.Fatal("saveMessageExportFiles() saved = true, want false")
	}
	if writeCalled {
		t.Fatal("write function called after directory dialog cancellation")
	}
	entries, err := os.ReadDir(parentDirectory)
	if err != nil {
		t.Fatalf("ReadDir() error = %v", err)
	}
	if len(entries) != 0 {
		t.Fatalf("parent directory contains %d entries after cancellation, want 0", len(entries))
	}
}

func TestSaveMessageExportFilesRejectsInvalidFilesBeforeDialog(t *testing.T) {
	tests := []struct {
		name  string
		files []MessageExportFile
	}{
		{name: "empty", files: nil},
		{name: "parent traversal", files: []MessageExportFile{{Filename: "../message.json"}}},
		{name: "backslash", files: []MessageExportFile{{Filename: `nested\message.json`}}},
		{name: "wrong extension", files: []MessageExportFile{{Filename: "message.txt"}}},
		{name: "invalid character", files: []MessageExportFile{{Filename: "message?.json"}}},
		{name: "case insensitive duplicate", files: []MessageExportFile{
			{Filename: "message.json"},
			{Filename: "MESSAGE.json"},
		}},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			dialogCalled := false
			_, err := saveMessageExportFiles(
				context.Background(),
				"persistent://public/default/orders",
				tt.files,
				func(context.Context, runtime.OpenDialogOptions) (string, error) {
					dialogCalled = true
					return "", nil
				},
				os.WriteFile,
			)
			if err == nil {
				t.Fatal("saveMessageExportFiles() error = nil, want validation error")
			}
			if dialogCalled {
				t.Fatal("directory dialog opened for invalid files")
			}
		})
	}
}

func TestSaveMessageExportFilesRemovesDirectoryAfterWriteFailure(t *testing.T) {
	parentDirectory := t.TempDir()
	wantErr := errors.New("disk full")
	writes := 0
	saved, err := saveMessageExportFiles(
		context.Background(),
		"persistent://public/default/orders",
		[]MessageExportFile{
			{Filename: "one.json", Content: "{\"value\":1}"},
			{Filename: "two.json", Content: "{\"value\":2}"},
		},
		func(context.Context, runtime.OpenDialogOptions) (string, error) { return parentDirectory, nil },
		func(path string, content []byte, mode os.FileMode) error {
			writes++
			if writes == 2 {
				return wantErr
			}
			return os.WriteFile(path, content, mode)
		},
	)
	if saved {
		t.Fatal("saveMessageExportFiles() saved = true, want false")
	}
	if !errors.Is(err, wantErr) {
		t.Fatalf("saveMessageExportFiles() error = %v, want wrapped %v", err, wantErr)
	}
	entries, readErr := os.ReadDir(parentDirectory)
	if readErr != nil {
		t.Fatalf("ReadDir() error = %v", readErr)
	}
	if len(entries) != 0 {
		t.Fatalf("parent directory contains %d entries after failure, want 0", len(entries))
	}
}

func TestCreateMessageExportDirectoryAddsSuffixOnCollision(t *testing.T) {
	parentDirectory := t.TempDir()
	if err := os.Mkdir(filepath.Join(parentDirectory, "orders-123"), 0o700); err != nil {
		t.Fatalf("Mkdir() collision fixture error = %v", err)
	}

	got, err := createMessageExportDirectory(parentDirectory, "orders", 123)
	if err != nil {
		t.Fatalf("createMessageExportDirectory() error = %v", err)
	}
	want := filepath.Join(parentDirectory, "orders-123-2")
	if got != want {
		t.Fatalf("createMessageExportDirectory() = %q, want %q", got, want)
	}
}

func onlyChildDirectory(t *testing.T, parentDirectory string) string {
	t.Helper()
	entries, err := os.ReadDir(parentDirectory)
	if err != nil {
		t.Fatalf("ReadDir() error = %v", err)
	}
	if len(entries) != 1 || !entries[0].IsDir() {
		t.Fatalf("parent entries = %#v, want one directory", entries)
	}
	return filepath.Join(parentDirectory, entries[0].Name())
}
