package main

import (
	"errors"
	"os"
	"path/filepath"
	"testing"

	"pulsardesk/internal/apperr"
	"pulsardesk/internal/profile"
	"pulsardesk/internal/schema"
)

const appTestSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"},
    {"name": "body", "type": "string"}
  ]
}`

func TestResolveReadableAvroSchemaPathReturnsValidationErrorForMissingFile(t *testing.T) {
	app := &App{avroCodec: schema.NewCodec()}
	p := profile.Profile{
		AvroSchemas: []profile.AvroSchemaMapping{
			{
				TopicPattern: "persistent://*/default/events",
				SchemaPath:   filepath.Join(t.TempDir(), "missing.avsc"),
			},
		},
	}

	_, err := app.resolveReadableAvroSchemaPath(p, "persistent://tenant-a/default/events-partition-0")
	if err == nil {
		t.Fatal("resolveReadableAvroSchemaPath() error = nil, want validation error")
	}
	if !errors.Is(err, apperr.ErrValidation) {
		t.Fatalf("resolveReadableAvroSchemaPath() error = %v, want validation error", err)
	}
}

func TestResolveReadableAvroSchemaPathReturnsSchemaPathWhenReadable(t *testing.T) {
	app := &App{avroCodec: schema.NewCodec()}
	schemaPath := writeAppTestSchema(t)
	p := profile.Profile{
		AvroSchemas: []profile.AvroSchemaMapping{
			{
				TopicPattern: "persistent://*/default/events",
				SchemaPath:   schemaPath,
			},
		},
	}

	got, err := app.resolveReadableAvroSchemaPath(p, "persistent://tenant-a/default/events-partition-0")
	if err != nil {
		t.Fatalf("resolveReadableAvroSchemaPath() error = %v", err)
	}
	if got != schemaPath {
		t.Fatalf("resolveReadableAvroSchemaPath() = %q, want %q", got, schemaPath)
	}
}

func TestResolveReadableAvroSchemaPathSupportsPathRelativeToConfigJSON(t *testing.T) {
	home := t.TempDir()
	wd := t.TempDir()
	t.Setenv("HOME", home)
	t.Chdir(wd)
	if err := os.WriteFile(filepath.Join(wd, ".pulsardesk.json"), []byte("{}"), 0o600); err != nil {
		t.Fatalf("WriteFile() config error = %v", err)
	}

	schemaPath := filepath.Join(wd, "schemas", "message.avsc")
	writeAppTestSchemaAt(t, schemaPath)
	app := &App{avroCodec: schema.NewCodec()}
	p := profile.Profile{
		AvroSchemas: []profile.AvroSchemaMapping{
			{
				TopicPattern: "persistent://*/default/events",
				SchemaPath:   filepath.Join("schemas", "message.avsc"),
			},
		},
	}

	got, err := app.resolveReadableAvroSchemaPath(p, "persistent://tenant-a/default/events")
	if err != nil {
		t.Fatalf("resolveReadableAvroSchemaPath() error = %v", err)
	}
	if got != schemaPath {
		t.Fatalf("resolveReadableAvroSchemaPath() = %q, want %q", got, schemaPath)
	}
}

func TestResolveRelativeAvroSchemaPathFallsBackToExecutableDirectory(t *testing.T) {
	root := t.TempDir()
	configPath := filepath.Join(root, "config", ".pulsardesk.json")
	executablePath := filepath.Join(root, "app", "pulsardesk.exe")
	schemaPath := filepath.Join(root, "app", "schemas", "message.avsc")
	writeAppTestSchemaAt(t, schemaPath)

	got, err := resolveRelativeAvroSchemaPath(filepath.Join("schemas", "message.avsc"), configPath, executablePath)
	if err != nil {
		t.Fatalf("resolveRelativeAvroSchemaPath() error = %v", err)
	}
	if got != schemaPath {
		t.Fatalf("resolveRelativeAvroSchemaPath() = %q, want %q", got, schemaPath)
	}
}

func TestRelativeAvroSchemaPickerPathPrefersConfigDirectory(t *testing.T) {
	root := t.TempDir()
	configPath := filepath.Join(root, ".pulsardesk.json")
	executablePath := filepath.Join(root, "bin", "pulsardesk.exe")
	selectedPath := filepath.Join(root, "schemas", "message.avro")

	got := relativeAvroSchemaPickerPath(selectedPath, configPath, executablePath)
	want := filepath.Join("schemas", "message.avro")
	if got != want {
		t.Fatalf("relativeAvroSchemaPickerPath() = %q, want %q", got, want)
	}
}

func TestRelativeAvroSchemaPickerPathFallsBackToExecutableDirectory(t *testing.T) {
	root := t.TempDir()
	configPath := filepath.Join(root, "config", ".pulsardesk.json")
	executablePath := filepath.Join(root, "app", "pulsardesk.exe")
	selectedPath := filepath.Join(root, "app", "schemas", "message.avro")

	got := relativeAvroSchemaPickerPath(selectedPath, configPath, executablePath)
	want := filepath.Join("schemas", "message.avro")
	if got != want {
		t.Fatalf("relativeAvroSchemaPickerPath() = %q, want %q", got, want)
	}
}

func TestRelativeAvroSchemaPickerPathKeepsExternalAbsolutePath(t *testing.T) {
	root := t.TempDir()
	other := t.TempDir()
	configPath := filepath.Join(root, ".pulsardesk.json")
	executablePath := filepath.Join(root, "pulsardesk.exe")
	selectedPath := filepath.Join(other, "schema.avsc")

	got := relativeAvroSchemaPickerPath(selectedPath, configPath, executablePath)
	if got != selectedPath {
		t.Fatalf("relativeAvroSchemaPickerPath() = %q, want %q", got, selectedPath)
	}
}

func TestValidateAvroSchemaTopicPattern(t *testing.T) {
	tests := []struct {
		name    string
		pattern string
		wantErr bool
	}{
		{name: "exact", pattern: "persistent://tenant/ns/topic"},
		{name: "non persistent exact", pattern: "non-persistent://tenant/ns/topic"},
		{name: "namespace wildcard", pattern: "persistent://tenant/ns/*"},
		{name: "tenant wildcard exact topic", pattern: "persistent://*/ns/topic"},
		{name: "empty", pattern: "", wantErr: true},
		{name: "not full topic", pattern: "tenant/ns/topic", wantErr: true},
		{name: "tenant wildcard namespace wildcard", pattern: "persistent://*/ns/*", wantErr: true},
		{name: "unsupported wildcard", pattern: "persistent://tenant/*", wantErr: true},
		{name: "multiple wildcards", pattern: "persistent://*/ns/*", wantErr: true},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := validateAvroSchemaTopicPattern(tt.pattern)
			if tt.wantErr && err == nil {
				t.Fatalf("validateAvroSchemaTopicPattern(%q) returned nil error", tt.pattern)
			}
			if !tt.wantErr && err != nil {
				t.Fatalf("validateAvroSchemaTopicPattern(%q) returned error: %v", tt.pattern, err)
			}
		})
	}
}

func TestValidateAvroSchemaMappingValidatesSchemaFile(t *testing.T) {
	validSchemaPath := writeAppTestSchema(t)
	invalidSchemaPath := filepath.Join(t.TempDir(), "broken.avsc")
	if err := os.WriteFile(invalidSchemaPath, []byte(`{"type":`), 0o600); err != nil {
		t.Fatal(err)
	}

	app := &App{avroCodec: schema.NewCodec()}
	if err := app.ValidateAvroSchemaMapping("", "persistent://tenant/ns/topic", validSchemaPath); err != nil {
		t.Fatalf("ValidateAvroSchemaMapping(valid) returned error: %v", err)
	}
	if err := app.ValidateAvroSchemaMapping("", "persistent://tenant/ns/topic", invalidSchemaPath); err == nil {
		t.Fatalf("ValidateAvroSchemaMapping(invalid schema) returned nil error")
	}
	if err := app.ValidateAvroSchemaMapping("", "persistent://tenant/*", validSchemaPath); err == nil {
		t.Fatalf("ValidateAvroSchemaMapping(invalid pattern) returned nil error")
	}
}

func writeAppTestSchema(t *testing.T) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "message.avsc")
	writeAppTestSchemaAt(t, path)
	return path
}

func writeAppTestSchemaAt(t *testing.T, path string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatalf("MkdirAll() error = %v", err)
	}
	if err := os.WriteFile(path, []byte(appTestSchema), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}
}
