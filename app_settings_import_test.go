package main

import (
	"context"
	"testing"

	"github.com/wailsapp/wails/v2/pkg/runtime"
)

func TestImportSettingsCancellationReturnsCancelledWithoutEvent(t *testing.T) {
	eventCalled := false
	app := &App{ctx: context.Background()}

	result, err := app.importSettings(
		func(_ context.Context, options runtime.OpenDialogOptions) (string, error) {
			if len(options.Filters) != 1 || options.Filters[0].Pattern != "*.json" {
				t.Fatalf("dialog filters = %#v, want one JSON filter", options.Filters)
			}
			return "", nil
		},
		func(string, any) {
			eventCalled = true
		},
	)
	if err != nil {
		t.Fatalf("importSettings() error = %v", err)
	}
	if !result.Cancelled {
		t.Fatal("importSettings() cancelled = false, want true")
	}
	if result.Imported != 0 || result.Skipped != 0 {
		t.Fatalf("importSettings() counts = imported %d, skipped %d; want zero", result.Imported, result.Skipped)
	}
	if eventCalled {
		t.Fatal("import event emitted after dialog cancellation")
	}
}
