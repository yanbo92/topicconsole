package messagefilter

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/PaesslerAG/jsonpath"
	"github.com/jmespath/go-jmespath"
)

// Filter describes the message fields that should be emitted to the caller.
// Empty fields do not constrain a message.
type Filter struct {
	Partition     string `json:"partition,omitempty"`
	EntryIDMin    string `json:"entryIdMin,omitempty"`
	EntryIDMax    string `json:"entryIdMax,omitempty"`
	TimestampFrom *int64 `json:"timestampFrom,omitempty"`
	TimestampTo   *int64 `json:"timestampTo,omitempty"`
	KeyPattern    string `json:"keyPattern,omitempty"`
	ValuePattern  string `json:"valuePattern,omitempty"`
	ValueMode     string `json:"valueMode,omitempty"`
}

// Message contains the metadata and decoded values needed for matching.
type Message struct {
	Partition    int32
	EntryID      int64
	Timestamp    time.Time
	Key          string
	RawValue     string
	DisplayValue string
}

type Matcher struct {
	partition    *int32
	entryIDMin   *int64
	entryIDMax   *int64
	from         *time.Time
	to           *time.Time
	keyPattern   string
	valueMatcher ValueMatcher
}

// ValueMatcher reports whether a value matches and returns the projected value
// used by search result displays.
type ValueMatcher func(rawValue, displayValue string) (bool, string)

// New validates and compiles a filter before a reader is started.
func New(filter Filter) (*Matcher, error) {
	m := &Matcher{
		keyPattern: strings.ToLower(strings.TrimSpace(filter.KeyPattern)),
	}
	var err error
	if m.partition, err = parseInt32(filter.Partition, "partition"); err != nil {
		return nil, err
	}
	if m.entryIDMin, err = parseInt64(filter.EntryIDMin, "entryIdMin"); err != nil {
		return nil, err
	}
	if m.entryIDMax, err = parseInt64(filter.EntryIDMax, "entryIdMax"); err != nil {
		return nil, err
	}
	if filter.TimestampFrom != nil {
		from := time.UnixMilli(*filter.TimestampFrom)
		m.from = &from
	}
	if filter.TimestampTo != nil {
		to := time.UnixMilli(*filter.TimestampTo)
		m.to = &to
	}
	if m.from != nil && m.to != nil && m.to.Before(*m.from) {
		return nil, fmt.Errorf("timestampTo must be greater than or equal to timestampFrom")
	}
	if m.entryIDMin != nil && m.entryIDMax != nil && *m.entryIDMin > *m.entryIDMax {
		return nil, fmt.Errorf("entryIdMax must be greater than or equal to entryIdMin")
	}
	m.valueMatcher, err = BuildValueMatcher(strings.TrimSpace(filter.ValuePattern), filter.ValueMode)
	if err != nil {
		return nil, err
	}
	return m, nil
}

func (m *Matcher) Empty() bool {
	return m == nil || (m.partition == nil && m.entryIDMin == nil && m.entryIDMax == nil &&
		m.from == nil && m.to == nil && m.keyPattern == "" && m.valueMatcher == nil)
}

// LowerBound returns the filter's publish-time lower bound, if present.
func (m *Matcher) LowerBound() *time.Time {
	if m == nil || m.from == nil {
		return nil
	}
	t := *m.from
	return &t
}

func (m *Matcher) Match(msg Message) bool {
	if m == nil {
		return true
	}
	if m.partition != nil && msg.Partition != *m.partition {
		return false
	}
	if m.entryIDMin != nil && msg.EntryID < *m.entryIDMin {
		return false
	}
	if m.entryIDMax != nil && msg.EntryID > *m.entryIDMax {
		return false
	}
	if m.from != nil && msg.Timestamp.Before(*m.from) {
		return false
	}
	if m.to != nil && msg.Timestamp.After(*m.to) {
		return false
	}
	if m.keyPattern != "" && !strings.Contains(strings.ToLower(msg.Key), m.keyPattern) {
		return false
	}
	if m.valueMatcher != nil {
		matched, _ := m.valueMatcher(msg.RawValue, msg.DisplayValue)
		if !matched {
			return false
		}
	}
	return true
}

func parseInt32(raw, field string) (*int32, error) {
	value := strings.TrimSpace(raw)
	if value == "" {
		return nil, nil
	}
	parsed, err := strconv.ParseInt(value, 10, 32)
	if err != nil {
		return nil, fmt.Errorf("%s must be an integer", field)
	}
	result := int32(parsed)
	return &result, nil
}

func parseInt64(raw, field string) (*int64, error) {
	value := strings.TrimSpace(raw)
	if value == "" {
		return nil, nil
	}
	parsed, err := strconv.ParseInt(value, 10, 64)
	if err != nil {
		return nil, fmt.Errorf("%s must be an integer", field)
	}
	return &parsed, nil
}

// BuildTextMatcher compiles a case-insensitive contains matcher.
func BuildTextMatcher(pattern string) func(string) bool {
	if pattern == "" {
		return nil
	}
	lower := strings.ToLower(pattern)
	return func(value string) bool {
		return strings.Contains(strings.ToLower(value), lower)
	}
}

// BuildValueMatcher compiles the value matching modes shared by stream and search.
func BuildValueMatcher(pattern, mode string) (ValueMatcher, error) {
	if pattern == "" {
		return nil, nil
	}
	switch strings.ToLower(strings.TrimSpace(mode)) {
	case "", "contains":
		contains := BuildTextMatcher(pattern)
		return func(rawValue, displayValue string) (bool, string) {
			if contains(rawValue) || (displayValue != rawValue && contains(displayValue)) {
				return true, displayValue
			}
			return false, ""
		}, nil
	case "jsonpath":
		compiled, err := jsonpath.New(pattern)
		if err != nil {
			return nil, fmt.Errorf("invalid JSONPath %q: %w", pattern, err)
		}
		return func(rawValue, displayValue string) (bool, string) {
			return matchProjectedValue(rawValue, displayValue, func(data any) (any, error) {
				return compiled(context.Background(), data)
			})
		}, nil
	case "jmespath":
		compiled, err := jmespath.Compile(pattern)
		if err != nil {
			return nil, fmt.Errorf("invalid JMESPath %q: %w", pattern, err)
		}
		return func(rawValue, displayValue string) (bool, string) {
			return matchProjectedValue(rawValue, displayValue, compiled.Search)
		}, nil
	default:
		return nil, fmt.Errorf("unsupported value mode %q", mode)
	}
}

func matchProjectedValue(rawValue, displayValue string, project func(any) (any, error)) (bool, string) {
	if matched, projected := projectValue(displayValue, project); matched {
		return true, projected
	}
	if displayValue != rawValue {
		return projectValue(rawValue, project)
	}
	return false, ""
}

func projectValue(value string, project func(any) (any, error)) (bool, string) {
	var data any
	if err := json.Unmarshal([]byte(value), &data); err != nil {
		return false, ""
	}
	projected, err := project(data)
	if err != nil || !hasProjectedValue(projected) {
		return false, ""
	}
	return true, formatProjectedValue(projected)
}

func hasProjectedValue(value any) bool {
	switch v := value.(type) {
	case nil:
		return false
	case bool:
		return v
	case string:
		return strings.TrimSpace(v) != ""
	case []any:
		for _, item := range v {
			if hasProjectedValue(item) {
				return true
			}
		}
		return false
	case map[string]any:
		return len(v) > 0
	default:
		return true
	}
}

func formatProjectedValue(value any) string {
	if items, ok := value.([]any); ok && len(items) == 1 {
		return formatProjectedValue(items[0])
	}
	if s, ok := value.(string); ok {
		return s
	}
	b, err := json.Marshal(value)
	if err != nil {
		return fmt.Sprint(value)
	}
	return string(b)
}
