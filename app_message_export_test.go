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
		wantPattern string
		wantFilter  runtime.FileFilter
	}{
		{
			name:        "json",
			format:      "json",
			content:     "[\n  {\"value\": \"hello\"}\n]",
			wantPattern: `^orders-partition-0-[0-9]+\.json$`,
			wantFilter:  runtime.FileFilter{DisplayName: "JSON Files", Pattern: "*.json"},
		},
		{
			name:        "csv",
			format:      "csv",
			content:     "partition,value\n0,hello",
			wantPattern: `^orders-partition-0-[0-9]+\.csv$`,
			wantFilter:  runtime.FileFilter{DisplayName: "CSV Files", Pattern: "*.csv"},
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			destination := filepath.Join(t.TempDir(), "export."+tt.format)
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
				os.WriteFile,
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

func TestSaveMessageExportCancelDoesNotWrite(t *testing.T) {
	writeCalled := false
	saved, err := saveMessageExport(
		context.Background(),
		"persistent://public/default/orders",
		"json",
		"[]",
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
		"json",
		"[]",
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
