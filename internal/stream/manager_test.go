package stream

import (
	"os"
	"path/filepath"
	"testing"

	"github.com/hamba/avro/v2"
	pdschema "github.com/yanbo92/topicconsole/internal/schema"
)

const streamTestSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"},
    {"name": "body", "type": "string"}
  ]
}`

func TestBuildDecodeUsesAvroSchema(t *testing.T) {
	schemaPath := writeStreamTestSchema(t)
	payload := encodeStreamTestPayload(t, map[string]any{"id": int64(9), "body": "stream"})

	got := buildDecode(pdschema.NewCodec(), schemaPath, nil, nil)(payload)
	if got.display != `{"body":"stream","id":9}` {
		t.Fatalf("decode().display = %q", got.display)
	}
	if got.detail != got.display {
		t.Fatalf("decode().detail = %q, want same as display", got.detail)
	}
	if got.decodeError != "" {
		t.Fatalf("decode().decodeError = %q, want empty", got.decodeError)
	}
}

func TestValidateReceiverQueueSize(t *testing.T) {
	for _, size := range []int{MinReceiverQueueSize, 1_000, MaxReceiverQueueSize} {
		if err := ValidateReceiverQueueSize(size); err != nil {
			t.Fatalf("ValidateReceiverQueueSize(%d) error = %v", size, err)
		}
	}
	for _, size := range []int{MinReceiverQueueSize - 1, MaxReceiverQueueSize + 1} {
		if err := ValidateReceiverQueueSize(size); err == nil {
			t.Fatalf("ValidateReceiverQueueSize(%d) error = nil", size)
		}
	}
}

func TestRemoveSessionID(t *testing.T) {
	got := removeSessionID([]string{"first", "removed", "last", "removed"}, "removed")
	if len(got) != 2 || got[0] != "first" || got[1] != "last" {
		t.Fatalf("removeSessionID() = %v, want [first last]", got)
	}
}

func TestBuildDecodeFallsBackToSafeString(t *testing.T) {
	schemaPath := writeStreamTestSchema(t)

	got := buildDecode(pdschema.NewCodec(), schemaPath, nil, nil)([]byte("plain text"))
	if got.display != "plain text" {
		t.Fatalf("decode().display = %q, want plain text", got.display)
	}
	if got.detail != "" {
		t.Fatalf("decode().detail = %q, want empty", got.detail)
	}
	if got.decodeError == "" {
		t.Fatal("decode().decodeError = empty, want decode error")
	}
}

func TestBuildDecodeReportsFirstDecodeMiss(t *testing.T) {
	schemaPath := writeStreamTestSchema(t)
	var reason string

	got := buildDecode(pdschema.NewCodec(), schemaPath, nil, func(r string) { reason = r })([]byte("plain text"))
	if got.display != "plain text" {
		t.Fatalf("decode().display = %q, want plain text", got.display)
	}
	if reason == "" {
		t.Fatal("decode miss reason = empty, want first miss callback")
	}
}

func writeStreamTestSchema(t *testing.T) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "message.avsc")
	if err := os.WriteFile(path, []byte(streamTestSchema), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}
	return path
}

func encodeStreamTestPayload(t *testing.T, value map[string]any) []byte {
	t.Helper()
	s, err := avro.Parse(streamTestSchema)
	if err != nil {
		t.Fatalf("Parse() error = %v", err)
	}
	payload, err := avro.Marshal(s, value)
	if err != nil {
		t.Fatalf("Marshal() error = %v", err)
	}
	return payload
}
