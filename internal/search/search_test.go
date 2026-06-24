package search

import (
	"testing"
	"time"
)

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
