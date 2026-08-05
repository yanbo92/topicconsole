package main

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/yanbo92/topicconsole/internal/apperr"
	"github.com/yanbo92/topicconsole/internal/broker"
	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/schema"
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
	if err := os.WriteFile(filepath.Join(wd, ".topicconsole.json"), []byte("{}"), 0o600); err != nil {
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
	configPath := filepath.Join(root, "config", ".topicconsole.json")
	executablePath := filepath.Join(root, "app", "topicconsole.exe")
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
	configPath := filepath.Join(root, ".topicconsole.json")
	executablePath := filepath.Join(root, "bin", "topicconsole.exe")
	selectedPath := filepath.Join(root, "schemas", "message.avro")

	got := relativeAvroSchemaPickerPath(selectedPath, configPath, executablePath)
	want := filepath.Join("schemas", "message.avro")
	if got != want {
		t.Fatalf("relativeAvroSchemaPickerPath() = %q, want %q", got, want)
	}
}

func TestRelativeAvroSchemaPickerPathFallsBackToExecutableDirectory(t *testing.T) {
	root := t.TempDir()
	configPath := filepath.Join(root, "config", ".topicconsole.json")
	executablePath := filepath.Join(root, "app", "topicconsole.exe")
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
	configPath := filepath.Join(root, ".topicconsole.json")
	executablePath := filepath.Join(root, "topicconsole.exe")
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

func TestResolveProducePayloadEncodesMappedTopic(t *testing.T) {
	schemaPath := writeAppTestSchema(t)
	app := &App{avroCodec: schema.NewCodec()}
	p := profile.Profile{
		AvroSchemas: []profile.AvroSchemaMapping{
			{TopicPattern: "persistent://*/default/events", SchemaPath: schemaPath},
		},
	}

	payload, resolvedSchemaPath, err := app.resolveProducePayload(p, broker.ProduceRequest{
		Topic: "persistent://tenant-a/default/events-partition-0",
		Value: `{"id":42,"body":"encoded"}`,
	})
	if err != nil {
		t.Fatalf("resolveProducePayload() error = %v", err)
	}
	if resolvedSchemaPath != filepath.Clean(schemaPath) {
		t.Fatalf("resolved schema path = %q, want %q", resolvedSchemaPath, filepath.Clean(schemaPath))
	}

	decoded, ok, err := app.avroCodec.DecodeJSON(resolvedSchemaPath, payload)
	if err != nil {
		t.Fatalf("DecodeJSON() error = %v", err)
	}
	if !ok {
		t.Fatal("DecodeJSON() ok = false, want true")
	}
	if decoded != `{"body":"encoded","id":42}` {
		t.Fatalf("decoded payload = %q", decoded)
	}
}

func TestResolveProducePayloadKeepsUnmappedValueRaw(t *testing.T) {
	app := &App{avroCodec: schema.NewCodec()}
	payload, schemaPath, err := app.resolveProducePayload(profile.Profile{}, broker.ProduceRequest{
		Topic: "persistent://tenant-a/default/events",
		Value: "plain text",
	})
	if err != nil {
		t.Fatalf("resolveProducePayload() error = %v", err)
	}
	if schemaPath != "" {
		t.Fatalf("schema path = %q, want empty for unmapped topic", schemaPath)
	}
	if string(payload) != "plain text" {
		t.Fatalf("payload = %q, want raw value", payload)
	}
}

func TestResolveProducePayloadRejectsInvalidAvroValue(t *testing.T) {
	schemaPath := writeAppTestSchema(t)
	app := &App{avroCodec: schema.NewCodec()}
	p := profile.Profile{
		AvroSchemas: []profile.AvroSchemaMapping{
			{TopicPattern: "persistent://tenant/default/events", SchemaPath: schemaPath},
		},
	}

	_, _, err := app.resolveProducePayload(p, broker.ProduceRequest{
		Topic: "persistent://tenant/default/events",
		Value: `{"id":"wrong","body":"encoded"}`,
	})
	if err == nil {
		t.Fatal("resolveProducePayload() error = nil, want validation error")
	}
	if !errors.Is(err, apperr.ErrValidation) {
		t.Fatalf("resolveProducePayload() error = %v, want validation error", err)
	}
}

func TestProduceMessageRejectsInvalidAvroBeforeConnecting(t *testing.T) {
	root := t.TempDir()
	home := filepath.Join(root, "home")
	work := filepath.Join(root, "work")
	if err := os.MkdirAll(home, 0o755); err != nil {
		t.Fatalf("MkdirAll(home) error = %v", err)
	}
	if err := os.MkdirAll(work, 0o755); err != nil {
		t.Fatalf("MkdirAll(work) error = %v", err)
	}
	t.Setenv("HOME", home)
	t.Chdir(work)

	schemaPath := writeAppTestSchema(t)
	store, err := profile.NewStore()
	if err != nil {
		t.Fatalf("profile.NewStore() error = %v", err)
	}
	if _, err := store.Create(profile.Profile{
		ID:     "avro-produce",
		Name:   "Avro Produce",
		Pulsar: profile.PulsarConfig{ServiceURL: "pulsar://127.0.0.1:1"},
		AvroSchemas: []profile.AvroSchemaMapping{
			{TopicPattern: "persistent://tenant/default/events", SchemaPath: schemaPath},
		},
	}); err != nil {
		t.Fatalf("store.Create() error = %v", err)
	}

	ctx, cancel := context.WithTimeout(context.Background(), time.Second)
	defer cancel()
	app := &App{ctx: ctx, profileStore: store, avroCodec: schema.NewCodec()}
	err = app.ProduceMessage("avro-produce", broker.ProduceRequest{
		Topic: "persistent://tenant/default/events",
		Value: `{"id":"wrong","body":"encoded"}`,
	})
	if !errors.Is(err, apperr.ErrValidation) {
		t.Fatalf("ProduceMessage() error = %v, want validation error before broker connection", err)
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
