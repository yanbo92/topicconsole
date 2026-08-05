package schema

import (
	"bytes"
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

const trailingDefaultReaderSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"},
    {"name": "body", "type": "string", "default": ""},
    {"name": "insertTimestamp", "type": "long", "default": 0}
  ]
}`

const trailingDefaultWriterSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"}
  ]
}`

const numericSchema = `{
  "type": "record",
  "name": "Numbers",
  "fields": [
    {"name": "i", "type": "int"},
    {"name": "l", "type": "long"},
    {"name": "f", "type": "float"},
    {"name": "d", "type": "double"},
    {"name": "values", "type": {"type": "array", "items": "int"}}
  ]
}`

const nullableLogicalNumericSchema = `{
  "type": "record",
  "name": "NullableNumbers",
  "fields": [
    {"name": "count", "type": ["null", "long"]},
    {"name": "day", "type": ["null", {"type": "int", "logicalType": "date"}]},
    {"name": "at", "type": {"type": "long", "logicalType": "timestamp-millis"}}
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
	wantDetail := `{"_topicconsole":{"avroTrailingBytes":{"base64":"dGFpbA==","length":4,"utf8":"tail"}},"body":"hello","id":42}`
	if detail != wantDetail {
		t.Fatalf("DecodeValue() detail = %q, want %q", detail, wantDetail)
	}
}

func TestCodecDecodeValueCanRejectTrailingBytes(t *testing.T) {
	schemaPath := writeTestSchema(t)
	payload := encodeTestPayload(t, map[string]any{"id": int64(42), "body": "hello"})
	payload = append(payload, []byte("tail")...)

	_, _, _, ok, err := NewCodec().DecodeValueWithOptions(schemaPath, payload, DecodeOptions{
		AllowTrailingBytes:         false,
		ApplyTrailingFieldDefaults: true,
	})
	if err == nil {
		t.Fatal("DecodeValueWithOptions() error = nil, want trailing-byte decode miss")
	}
	if !IsDecodeMiss(err) {
		t.Fatalf("DecodeValueWithOptions() error = %v, want decode miss", err)
	}
	if ok {
		t.Fatal("DecodeValueWithOptions() ok = true, want false")
	}
}

func TestCodecDecodeJSONAppliesTrailingFieldDefaults(t *testing.T) {
	schemaPath := writeSchema(t, trailingDefaultReaderSchema)
	payload := encodePayload(t, trailingDefaultWriterSchema, map[string]any{"id": int64(42)})

	got, _, notice, ok, err := NewCodec().DecodeValueWithNotice(schemaPath, payload)
	if err != nil {
		t.Fatalf("DecodeValueWithNotice() error = %v", err)
	}
	if !ok {
		t.Fatal("DecodeValueWithNotice() ok = false, want true")
	}
	want := `{"body":"","id":42,"insertTimestamp":0}`
	if got != want {
		t.Fatalf("DecodeValueWithNotice() = %q, want %q", got, want)
	}
	wantNotice := "Applied Avro defaults for missing trailing fields: body, insertTimestamp"
	if notice != wantNotice {
		t.Fatalf("DecodeValueWithNotice() notice = %q, want %q", notice, wantNotice)
	}
}

func TestCodecDecodeJSONCanDisableTrailingFieldDefaults(t *testing.T) {
	schemaPath := writeSchema(t, trailingDefaultReaderSchema)
	payload := encodePayload(t, trailingDefaultWriterSchema, map[string]any{"id": int64(42)})

	_, _, _, ok, err := NewCodec().DecodeValueWithOptions(schemaPath, payload, DecodeOptions{
		AllowTrailingBytes:         true,
		ApplyTrailingFieldDefaults: false,
	})
	if err == nil {
		t.Fatal("DecodeValueWithOptions() error = nil, want decode miss")
	}
	if !IsDecodeMiss(err) {
		t.Fatalf("DecodeValueWithOptions() error = %v, want decode miss", err)
	}
	if ok {
		t.Fatal("DecodeValueWithOptions() ok = true, want false")
	}
}

func TestCodecEncodeJSONRoundTripsRecord(t *testing.T) {
	schemaPath := writeTestSchema(t)
	codec := NewCodec()

	payload, err := codec.EncodeJSON(schemaPath, `{"id":42,"body":"hello"}`)
	if err != nil {
		t.Fatalf("EncodeJSON() error = %v", err)
	}

	got, ok, err := codec.DecodeJSON(schemaPath, payload)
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

func TestCodecEncodeJSONConvertsNumericFields(t *testing.T) {
	schemaPath := writeSchema(t, numericSchema)
	codec := NewCodec()

	payload, err := codec.EncodeJSON(schemaPath, `{"i":3,"l":9223372036854775807,"f":2.25,"d":1.5,"values":[5,6]}`)
	if err != nil {
		t.Fatalf("EncodeJSON() error = %v", err)
	}

	got, ok, err := codec.DecodeJSON(schemaPath, payload)
	if err != nil {
		t.Fatalf("DecodeJSON() error = %v", err)
	}
	if !ok {
		t.Fatal("DecodeJSON() ok = false, want true")
	}
	want := `{"d":1.5,"f":2.25,"i":3,"l":9223372036854775807,"values":[5,6]}`
	if got != want {
		t.Fatalf("DecodeJSON() = %q, want %q", got, want)
	}
}

func TestCodecEncodeJSONSupportsNullableAndLogicalNumericFields(t *testing.T) {
	schemaPath := writeSchema(t, nullableLogicalNumericSchema)
	codec := NewCodec()

	payload, err := codec.EncodeJSON(schemaPath, `{"count":9223372036854775807,"day":20000,"at":1700000000123}`)
	if err != nil {
		t.Fatalf("EncodeJSON() error = %v", err)
	}
	want := encodePayload(t, nullableLogicalNumericSchema, map[string]any{
		"count": map[string]any{"long": int64(9223372036854775807)},
		"day":   map[string]any{"int.date": int(20000)},
		"at":    int64(1700000000123),
	})
	if !bytes.Equal(payload, want) {
		t.Fatalf("EncodeJSON() payload = %v, want %v", payload, want)
	}
}

func TestCodecEncodeJSONRejectsMalformedOrTrailingValues(t *testing.T) {
	schemaPath := writeTestSchema(t)
	codec := NewCodec()
	for _, value := range []string{
		`{"id":42,"body":`,
		`{"id":42,"body":"hello"} {"id":43,"body":"again"}`,
	} {
		if _, err := codec.EncodeJSON(schemaPath, value); err == nil {
			t.Fatalf("EncodeJSON(%q) error = nil, want error", value)
		}
	}
}

func TestCodecEncodeJSONRejectsAvroTypeMismatch(t *testing.T) {
	schemaPath := writeTestSchema(t)
	if _, err := NewCodec().EncodeJSON(schemaPath, `{"id":"not-a-number","body":"hello"}`); err == nil {
		t.Fatal("EncodeJSON() error = nil, want Avro type mismatch")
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
