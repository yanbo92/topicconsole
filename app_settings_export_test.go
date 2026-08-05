package main

import (
	"context"
	"os"
	"testing"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

func TestExportSettingsCancellationReturnsCancelledWithoutWrite(t *testing.T) {
	writeCalled := false
	app := &App{ctx: context.Background()}

	result, err := app.exportSettings(
		false,
		func(_ context.Context, options runtime.SaveDialogOptions) (string, error) {
			if options.DefaultFilename != "topicconsole-backup.json" {
				t.Fatalf("default filename = %q", options.DefaultFilename)
			}
			return "", nil
		},
		func(string, []byte, os.FileMode) error {
			writeCalled = true
			return nil
		},
	)

	if err != nil {
		t.Fatalf("exportSettings() error = %v", err)
	}
	if !result.Cancelled {
		t.Fatal("exportSettings() cancelled = false, want true")
	}
	if writeCalled {
		t.Fatal("exportSettings() wrote a file after dialog cancellation")
	}
}
