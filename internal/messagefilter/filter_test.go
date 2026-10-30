package messagefilter

import (
	"testing"
	"time"
)

func TestMatcherCombinesMetadataTimeAndValueFilters(t *testing.T) {
	from := int64(1_700_000_000_000)
	to := int64(1_700_000_010_000)
	m, err := New(Filter{
		Partition:     "1",
		EntryIDMin:    "10",
		EntryIDMax:    "20",
		TimestampFrom: &from,
		TimestampTo:   &to,
		KeyPattern:    "order",
		ValuePattern:  "$.status",
		ValueMode:     "jsonpath",
	})
	if err != nil {
		t.Fatalf("New() error = %v", err)
	}

	if !m.Match(Message{
		Partition:    1,
		EntryID:      15,
		Timestamp:    unixMilli(from + 1),
		Key:          "order-42",
		RawValue:     `{"status":"ready"}`,
		DisplayValue: `{"status":"ready"}`,
	}) {
		t.Fatal("matching message was rejected")
	}
	if m.Match(Message{Partition: 2, EntryID: 15, Timestamp: unixMilli(from + 1), Key: "order-42", RawValue: `{"status":"ready"}`, DisplayValue: `{"status":"ready"}`}) {
		t.Fatal("wrong partition matched")
	}
	if m.Match(Message{Partition: 1, EntryID: 15, Timestamp: unixMilli(from + 1), Key: "order-42", RawValue: `{"state":"pending"}`, DisplayValue: `{"state":"pending"}`}) {
		t.Fatal("missing JSONPath projection matched")
	}
}

func TestMatcherRejectsInvalidFilter(t *testing.T) {
	if _, err := New(Filter{EntryIDMin: "bad"}); err == nil {
		t.Fatal("invalid entry ID accepted")
	}
	if _, err := New(Filter{ValuePattern: "[", ValueMode: "jsonpath"}); err == nil {
		t.Fatal("invalid JSONPath accepted")
	}
	from := int64(20)
	to := int64(10)
	if _, err := New(Filter{TimestampFrom: &from, TimestampTo: &to}); err == nil {
		t.Fatal("inverted timestamp range accepted")
	}
}

func unixMilli(ms int64) (t time.Time) {
	return time.UnixMilli(ms)
}

func TestMatcherBoundsAndValidation(t *testing.T) {
	from, to := int64(1000), int64(2000)
	matcher, err := New(Filter{Partition: " 1 ", EntryIDMin: "10", EntryIDMax: "20", TimestampFrom: &from, TimestampTo: &to, KeyPattern: " ORDER ", ValuePattern: " READY "})
	if err != nil {
		t.Fatal(err)
	}
	base := Message{Partition: 1, EntryID: 10, Timestamp: time.UnixMilli(from), Key: "Order-1", DisplayValue: "ready"}
	if !matcher.Match(base) {
		t.Fatal("inclusive lower bound rejected")
	}
	base.EntryID, base.Timestamp = 20, time.UnixMilli(to)
	if !matcher.Match(base) {
		t.Fatal("inclusive upper bound rejected")
	}
	for name, mutate := range map[string]func(*Message){
		"partition":   func(m *Message) { m.Partition = 2 },
		"entry below": func(m *Message) { m.EntryID = 9 },
		"entry above": func(m *Message) { m.EntryID = 21 },
		"time below":  func(m *Message) { m.Timestamp = time.UnixMilli(from - 1) },
		"time above":  func(m *Message) { m.Timestamp = time.UnixMilli(to + 1) },
		"key":         func(m *Message) { m.Key = "other" },
		"value":       func(m *Message) { m.DisplayValue = "other" },
	} {
		t.Run(name, func(t *testing.T) {
			msg := base
			mutate(&msg)
			if matcher.Match(msg) {
				t.Fatal("nonmatching message accepted")
			}
		})
	}
	for _, invalid := range []Filter{
		{Partition: "2147483648"}, {EntryIDMin: "9223372036854775808"},
		{EntryIDMin: "20", EntryIDMax: "10"}, {ValuePattern: "[", ValueMode: "jmespath"},
		{ValuePattern: "value", ValueMode: "unsupported"},
	} {
		if _, err := New(invalid); err == nil {
			t.Fatalf("invalid filter accepted: %+v", invalid)
		}
	}
}

func TestProjectionTruthinessAndRawFallback(t *testing.T) {
	for _, mode := range []string{"jsonpath", "jmespath"} {
		expression := "value"
		if mode == "jsonpath" {
			expression = "$.value"
		}
		matcher, err := BuildValueMatcher(expression, mode)
		if err != nil {
			t.Fatal(err)
		}
		for _, tc := range []struct {
			json    string
			matches bool
		}{
			{`null`, false}, {`false`, false}, {`" "`, false}, {`[]`, false}, {`{}`, false},
			{`[null,false,""]`, false}, {`0`, true}, {`true`, true}, {`[0]`, true}, {`{"id":0}`, true},
		} {
			value := `{"value":` + tc.json + `}`
			matched, _ := matcher(value, value)
			if matched != tc.matches {
				t.Errorf("%s on %s = %v, want %v", mode, value, matched, tc.matches)
			}
		}
		matched, projected := matcher(`{"value":"raw"}`, `{"other":true}`)
		if !matched || projected != "raw" {
			t.Errorf("%s raw fallback = %v, %q", mode, matched, projected)
		}
		matched, projected = matcher(`{"value":"raw"}`, `{"value":"decoded"}`)
		if !matched || projected != "decoded" {
			t.Errorf("%s display preference = %v, %q", mode, matched, projected)
		}
	}
}

// jsonpath-plus expressions outside the shared Go engine must fail explicitly;
// an unsupported predicate must never silently create an unfiltered observer.
func TestUnsupportedJSONPathDialectIsRejected(t *testing.T) {
	if _, err := New(Filter{ValueMode: "jsonpath", ValuePattern: "$.items[?(@.x===1)].name"}); err == nil {
		t.Fatal("unsupported strict-equality JSONPath predicate accepted")
	}
}
