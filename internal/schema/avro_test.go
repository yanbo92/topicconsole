package schema

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/hamba/avro/v2"
)

const testSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"},
    {"name": "body", "type": "string"}
  ]
}`

const leadingZeroSchema = `{
  "type": "record",
  "name": "ACLLog",
  "fields": [
    {"name": "v", "type": "int"},
    {"name": "body", "type": "string"}
  ]
}`

func TestCodecDecodeJSONDecodesBareAvro(t *testing.T) {
	schemaPath := writeTestSchema(t)
	payload := encodeTestPayload(t, map[string]any{"id": int64(42), "body": "hello"})

	got, ok, err := NewCodec().DecodeJSON(schemaPath, payload)
	if err != nil {
		t.Fatalf("DecodeJSON() error = %v", err)
	}
	if !ok {
		t.Fatal("DecodeJSON() ok = false, want true")
	}
	if got != `{"body":"hello","id":42}` {
		t.Fatalf("DecodeJSON() = %q", got)
	}
}

func TestCodecDecodeJSONDecodesConfluentWrappedAvro(t *testing.T) {
	schemaPath := writeTestSchema(t)
	payload := encodeTestPayload(t, map[string]any{"id": int64(7), "body": "wrapped"})
	payload = append([]byte{0x00, 0x00, 0x00, 0x00, 0x2a}, payload...)

	got, ok, err := NewCodec().DecodeJSON(schemaPath, payload)
	if err != nil {
		t.Fatalf("DecodeJSON() error = %v", err)
	}
	if !ok {
		t.Fatal("DecodeJSON() ok = false, want true")
	}
	if got != `{"body":"wrapped","id":7}` {
		t.Fatalf("DecodeJSON() = %q", got)
	}
}

func TestCodecDecodeJSONPrefersBarePayloadThatStartsWithZeroByte(t *testing.T) {
	schemaPath := writeSchema(t, leadingZeroSchema)
	payload := encodePayload(t, leadingZeroSchema, map[string]any{"v": 0, "body": "zero"})

	got, ok, err := NewCodec().DecodeJSON(schemaPath, payload)
	if err != nil {
		t.Fatalf("DecodeJSON() error = %v", err)
	}
	if !ok {
		t.Fatal("DecodeJSON() ok = false, want true")
	}
	if got != `{"body":"zero","v":0}` {
		t.Fatalf("DecodeJSON() = %q", got)
	}
}

func TestCodecDecodeJSONAcceptsAvroPayloadWithTrailingBytes(t *testing.T) {
	schemaPath := writeTestSchema(t)
	payload := encodeTestPayload(t, map[string]any{"id": int64(42), "body": "hello"})
	payload = append(payload, []byte("tail")...)

	got, ok, err := NewCodec().DecodeJSON(schemaPath, payload)
	if err != nil {
		t.Fatalf("DecodeJSON() error = %v", err)
	}
	if !ok {
		t.Fatal("DecodeJSON() ok = false, want true")
	}
	want := `{"body":"hello","id":42}`
	if got != want {
		t.Fatalf("DecodeJSON() = %q, want %q", got, want)
	}
}

func TestCodecDecodeValueIncludesTrailingBytesOnlyInDetail(t *testing.T) {
	schemaPath := writeTestSchema(t)
	payload := encodeTestPayload(t, map[string]any{"id": int64(42), "body": "hello"})
	payload = append(payload, []byte("tail")...)

	display, detail, ok, err := NewCodec().DecodeValue(schemaPath, payload)
	if err != nil {
		t.Fatalf("DecodeValue() error = %v", err)
	}
	if !ok {
		t.Fatal("DecodeValue() ok = false, want true")
	}
	if display != `{"body":"hello","id":42}` {
		t.Fatalf("DecodeValue() display = %q", display)
	}
	wantDetail := `{"_pulsardesk":{"avroTrailingBytes":{"base64":"dGFpbA==","length":4,"utf8":"tail"}},"body":"hello","id":42}`
	if detail != wantDetail {
		t.Fatalf("DecodeValue() detail = %q, want %q", detail, wantDetail)
	}
}

func TestCodecDecodeJSONReturnsFalseOnDecodeMiss(t *testing.T) {
	schemaPath := writeTestSchema(t)

	got, ok, err := NewCodec().DecodeJSON(schemaPath, []byte("plain text"))
	if err != nil {
		t.Fatalf("DecodeJSON() error = %v", err)
	}
	if ok {
		t.Fatal("DecodeJSON() ok = true, want false")
	}
	if got != "" {
		t.Fatalf("DecodeJSON() = %q, want empty", got)
	}
}

func writeTestSchema(t *testing.T) string {
	t.Helper()
	return writeSchema(t, testSchema)
}

func writeSchema(t *testing.T, schema string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "message.avsc")
	if err := os.WriteFile(path, []byte(schema), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}
	return path
}

func encodeTestPayload(t *testing.T, value map[string]any) []byte {
	t.Helper()
	return encodePayload(t, testSchema, value)
}

func encodePayload(t *testing.T, schema string, value map[string]any) []byte {
	t.Helper()
	s, err := avro.Parse(schema)
	if err != nil {
		t.Fatalf("Parse() error = %v", err)
	}
	payload, err := avro.Marshal(s, value)
	if err != nil {
		t.Fatalf("Marshal() error = %v", err)
	}
	return payload
}
