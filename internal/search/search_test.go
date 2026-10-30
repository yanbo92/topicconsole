package search

import (
	"os"
	"path/filepath"
	"testing"
	"time"

	"github.com/hamba/avro/v2"
	pdschema "github.com/yanbo92/topicconsole/internal/schema"
)

const searchTestSchema = `{
  "type": "record",
  "name": "Message",
  "fields": [
    {"name": "id", "type": "long"},
    {"name": "body", "type": "string"}
  ]
}`

func TestNewPublishTimeWindowUsesUnixMillis(t *testing.T) {
	from := int64(1_700_000_000_123)
	to := int64(1_700_000_001_456)

	w, err := newPublishTimeWindow(SearchRequest{
		TimestampFrom: &from,
		TimestampTo:   &to,
	})
	if err != nil {
		t.Fatalf("newPublishTimeWindow: %v", err)
	}

	if !w.hasFrom || !w.from.Equal(time.UnixMilli(from)) {
		t.Fatalf("from = %v (%v), want %v", w.from, w.hasFrom, time.UnixMilli(from))
	}
	if !w.hasTo || !w.to.Equal(time.UnixMilli(to)) {
		t.Fatalf("to = %v (%v), want %v", w.to, w.hasTo, time.UnixMilli(to))
	}
}

func TestPublishTimeWindowRejectsInvertedRange(t *testing.T) {
	from := int64(2000)
	to := int64(1000)

	if _, err := newPublishTimeWindow(SearchRequest{
		TimestampFrom: &from,
		TimestampTo:   &to,
	}); err == nil {
		t.Fatal("expected inverted timestamp range error")
	}
}

func TestPublishTimeWindowBoundsAreInclusive(t *testing.T) {
	from := int64(1000)
	to := int64(2000)
	w, err := newPublishTimeWindow(SearchRequest{
		TimestampFrom: &from,
		TimestampTo:   &to,
	})
	if err != nil {
		t.Fatalf("newPublishTimeWindow: %v", err)
	}

	if w.beforeFrom(time.UnixMilli(from)) {
		t.Fatal("from bound should be inclusive")
	}
	if w.afterTo(time.UnixMilli(to)) {
		t.Fatal("to bound should be inclusive")
	}
	if !w.beforeFrom(time.UnixMilli(from - 1)) {
		t.Fatal("time before from should be outside range")
	}
	if !w.afterTo(time.UnixMilli(to + 1)) {
		t.Fatal("time after to should be outside range")
	}
}

func TestBuildValueMatcherContainsUsesDecodedDisplayValue(t *testing.T) {
	match, err := buildValueMatcher("Decoded", "contains")
	if err != nil {
		t.Fatalf("buildValueMatcher: %v", err)
	}

	matched, display := match("raw bytes", `{"message":"Decoded payload"}`)
	if !matched {
		t.Fatal("expected decoded display value to match")
	}
	if display != `{"message":"Decoded payload"}` {
		t.Fatalf("display = %q, want decoded payload", display)
	}
}

func TestBuildDecodeUsesAvroSchema(t *testing.T) {
	schemaPath := writeSearchTestSchema(t)
	payload := encodeSearchTestPayload(t, map[string]any{"id": int64(10), "body": "search"})

	got := buildDecode(pdschema.NewCodec(), schemaPath, nil, nil)(payload)
	if got.display != `{"body":"search","id":10}` {
		t.Fatalf("decode().display = %q", got.display)
	}
	if got.detail != got.display {
		t.Fatalf("decode().detail = %q, want same as display", got.detail)
	}
	if got.decodeError != "" {
		t.Fatalf("decode().decodeError = %q, want empty", got.decodeError)
	}
}

func TestBuildDecodeFallsBackToSafeString(t *testing.T) {
	schemaPath := writeSearchTestSchema(t)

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
	schemaPath := writeSearchTestSchema(t)
	var reason string

	got := buildDecode(pdschema.NewCodec(), schemaPath, nil, func(r string) { reason = r })([]byte("plain text"))
	if got.display != "plain text" {
		t.Fatalf("decode().display = %q, want plain text", got.display)
	}
	if reason == "" {
		t.Fatal("decode miss reason = empty, want first miss callback")
	}
}

func TestBuildValueMatcherJSONPathProjectsValue(t *testing.T) {
	match, err := buildValueMatcher("$.needle.trace", "jsonpath")
	if err != nil {
		t.Fatalf("buildValueMatcher: %v", err)
	}

	matched, display := match(`{"needle":{"trace":"jsonpath-target"}}`, `{"needle":{"trace":"jsonpath-target"}}`)
	if !matched {
		t.Fatal("expected JSONPath expression to match")
	}
	if display != "jsonpath-target" {
		t.Fatalf("display = %q, want jsonpath-target", display)
	}

	matched, _ = match(`{"other":{"trace":"miss"}}`, `{"other":{"trace":"miss"}}`)
	if matched {
		t.Fatal("expected missing JSONPath projection not to match")
	}
}

func TestBuildValueMatcherJMESPathProjectsValue(t *testing.T) {
	match, err := buildValueMatcher("needle.trace", "jmespath")
	if err != nil {
		t.Fatalf("buildValueMatcher: %v", err)
	}

	matched, display := match(`{"needle":{"trace":"jmespath-target"}}`, `{"needle":{"trace":"jmespath-target"}}`)
	if !matched {
		t.Fatal("expected JMESPath expression to match")
	}
	if display != "jmespath-target" {
		t.Fatalf("display = %q, want jmespath-target", display)
	}

	matched, _ = match(`{"other":{"trace":"miss"}}`, `{"other":{"trace":"miss"}}`)
	if matched {
		t.Fatal("expected missing JMESPath projection not to match")
	}
}

func TestBuildValueMatcherRejectsInvalidMode(t *testing.T) {
	if _, err := buildValueMatcher("value", "regex"); err == nil {
		t.Fatal("expected unsupported value mode error")
	}
}

func writeSearchTestSchema(t *testing.T) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "message.avsc")
	if err := os.WriteFile(path, []byte(searchTestSchema), 0o600); err != nil {
		t.Fatalf("WriteFile() error = %v", err)
	}
	return path
}

func encodeSearchTestPayload(t *testing.T, value map[string]any) []byte {
	t.Helper()
	s, err := avro.Parse(searchTestSchema)
	if err != nil {
		t.Fatalf("Parse() error = %v", err)
	}
	payload, err := avro.Marshal(s, value)
	if err != nil {
		t.Fatalf("Marshal() error = %v", err)
	}
	return payload
}

func TestSearchContainsPreservesWhitespace(t *testing.T) {
	match := buildTextMatcher(" needle ")
	if match("needle") || !match("a needle b") {
		t.Fatal("search text matcher must preserve literal whitespace")
	}
	value, err := buildValueMatcher(" ", "contains")
	if err != nil || value == nil {
		t.Fatalf("whitespace value matcher = %v", err)
	}
	if matched, _ := value("plain", "plain"); matched {
		t.Fatal("whitespace-only contains pattern must not match every value")
	}
	if matched, _ := value("two words", "two words"); !matched {
		t.Fatal("literal whitespace was not matched")
	}
}
