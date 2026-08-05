package schema

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/hamba/avro/v2"
)

// Codec encodes and decodes Avro payloads using local .avsc files.
type Codec struct {
	mu      sync.Mutex
	schemas map[string]*schemaEntry
	encoder avro.API
}

type schemaEntry struct {
	schema        avro.Schema
	decodeSchemas []decodeSchema
}

type decodeSchema struct {
	schema avro.Schema
	notice string
}

type DecodeOptions struct {
	AllowTrailingBytes         bool `json:"allowTrailingBytes"`
	ApplyTrailingFieldDefaults bool `json:"applyTrailingFieldDefaults"`
}

type decodeResult struct {
	display  string
	detail   string
	notice   string
	trailing int
}

type DecodeMissError struct {
	reasons []string
}

func (e *DecodeMissError) Error() string {
	if len(e.reasons) == 0 {
		return "avro decode mismatch"
	}
	return strings.Join(e.reasons, "; ")
}

func IsDecodeMiss(err error) bool {
	var miss *DecodeMissError
	return errors.As(err, &miss)
}

func NewCodec() *Codec {
	encoder := avro.Config{}.Freeze()
	encoder.RegisterTypeConverters(
		jsonNumberConverter{typ: avro.Int},
		jsonNumberConverter{typ: avro.Long},
		jsonNumberConverter{typ: avro.Float},
		jsonNumberConverter{typ: avro.Double},
		jsonNumberConverter{typ: avro.Int, logical: avro.Date},
		jsonNumberConverter{typ: avro.Int, logical: avro.TimeMillis},
		jsonNumberConverter{typ: avro.Long, logical: avro.TimeMicros},
		jsonNumberConverter{typ: avro.Long, logical: avro.TimestampMillis},
		jsonNumberConverter{typ: avro.Long, logical: avro.TimestampMicros},
		jsonNumberConverter{typ: avro.Long, logical: avro.LocalTimestampMillis},
		jsonNumberConverter{typ: avro.Long, logical: avro.LocalTimestampMicros},
		jsonNumberUnionConverter{},
	)
	return &Codec{schemas: make(map[string]*schemaEntry), encoder: encoder}
}

func DefaultDecodeOptions() DecodeOptions {
	return DecodeOptions{
		AllowTrailingBytes:         true,
		ApplyTrailingFieldDefaults: true,
	}
}

// Validate ensures schemaPath exists and can be parsed as an Avro schema.
func (c *Codec) Validate(schemaPath string) error {
	schemaPath = strings.TrimSpace(schemaPath)
	if schemaPath == "" {
		return nil
	}
	_, err := c.load(schemaPath)
	return err
}

// EncodeJSON parses one JSON value and encodes it as bare Avro binary using
// schemaPath. JSON numbers are kept lossless until the Avro field type is
// known, then converted to the native numeric type expected by hamba/avro.
func (c *Codec) EncodeJSON(schemaPath, value string) ([]byte, error) {
	schemaPath = strings.TrimSpace(schemaPath)
	if schemaPath == "" {
		return nil, errors.New("schema path is required")
	}
	if strings.TrimSpace(value) == "" {
		return nil, errors.New("value is required")
	}

	entry, err := c.load(schemaPath)
	if err != nil {
		return nil, err
	}

	decoder := json.NewDecoder(strings.NewReader(value))
	decoder.UseNumber()
	var input any
	if err := decoder.Decode(&input); err != nil {
		return nil, fmt.Errorf("parse JSON value: %w", err)
	}
	var trailing any
	if err := decoder.Decode(&trailing); err != io.EOF {
		if err == nil {
			return nil, errors.New("parse JSON value: multiple JSON values")
		}
		return nil, fmt.Errorf("parse JSON value: %w", err)
	}

	if number, ok := input.(json.Number); ok {
		input, err = convertJSONNumber(number, entry.schema.Type())
		if err != nil {
			return nil, fmt.Errorf("encode JSON value: %w", err)
		}
	}

	payload, err := c.encoder.Marshal(entry.schema, input)
	if err != nil {
		return nil, fmt.Errorf("encode Avro value: %w", err)
	}
	return payload, nil
}

// DecodeJSON decodes raw Avro bytes with schemaPath and returns JSON text.
// The boolean is false for normal per-message decode misses so callers can
// fall back to the raw payload without surfacing an error to users.
func (c *Codec) DecodeJSON(schemaPath string, raw []byte) (string, bool, error) {
	decoded, _, ok, err := c.DecodeValue(schemaPath, raw)
	if IsDecodeMiss(err) {
		return "", false, nil
	}
	return decoded, ok, err
}

// DecodeValue decodes raw Avro bytes and returns both the primary display JSON
// and an optional detail JSON that includes trailing-byte metadata.
func (c *Codec) DecodeValue(schemaPath string, raw []byte) (string, string, bool, error) {
	display, detail, _, ok, err := c.DecodeValueWithNotice(schemaPath, raw)
	return display, detail, ok, err
}

// DecodeValueWithNotice decodes raw Avro bytes and returns an optional notice
// when the codec applies compatibility handling such as reader defaults.
func (c *Codec) DecodeValueWithNotice(schemaPath string, raw []byte) (string, string, string, bool, error) {
	return c.DecodeValueWithOptions(schemaPath, raw, DefaultDecodeOptions())
}

func (c *Codec) DecodeValueWithOptions(schemaPath string, raw []byte, opts DecodeOptions) (string, string, string, bool, error) {
	schemaPath = strings.TrimSpace(schemaPath)
	if schemaPath == "" || len(raw) == 0 {
		return "", "", "", false, nil
	}

	entry, err := c.load(schemaPath)
	if err != nil {
		return "", "", "", false, err
	}

	reasons := make([]string, 0, 2)
	var best *decodeResult
	if decoded, ok, err := decodeJSON(entry, raw, "bare avro", opts); ok {
		best = &decoded
		if decoded.trailing == 0 {
			return decoded.display, decoded.detail, decoded.notice, true, nil
		}
	} else if err != nil {
		reasons = append(reasons, err.Error())
	}
	if len(raw) >= 5 && raw[0] == 0x00 {
		if decoded, ok, err := decodeJSON(entry, raw[5:], "confluent-framed avro", opts); ok {
			if best == nil || decoded.trailing < best.trailing {
				best = &decoded
			}
			if decoded.trailing == 0 {
				return decoded.display, decoded.detail, decoded.notice, true, nil
			}
		} else if err != nil {
			reasons = append(reasons, err.Error())
		}
	}
	if best != nil {
		return best.display, best.detail, best.notice, true, nil
	}
	return "", "", "", false, &DecodeMissError{reasons: reasons}
}

// DecodeJSONDetailed decodes raw Avro bytes with schemaPath and preserves the
// first decode-miss reason for diagnostics.
func (c *Codec) DecodeJSONDetailed(schemaPath string, raw []byte) (string, bool, error) {
	display, _, ok, err := c.DecodeValue(schemaPath, raw)
	return display, ok, err
}

func (c *Codec) load(schemaPath string) (*schemaEntry, error) {
	abs, err := filepath.Abs(schemaPath)
	if err != nil {
		return nil, fmt.Errorf("resolve schema path %q: %w", schemaPath, err)
	}

	c.mu.Lock()
	defer c.mu.Unlock()
	if s, ok := c.schemas[abs]; ok {
		return s, nil
	}

	data, err := os.ReadFile(abs)
	if err != nil {
		return nil, fmt.Errorf("read avro schema %q: %w", abs, err)
	}
	s, err := avro.ParseBytes(data)
	if err != nil {
		return nil, fmt.Errorf("parse avro schema %q: %w", abs, err)
	}
	entry := &schemaEntry{schema: s, decodeSchemas: buildDecodeSchemas(s)}
	c.schemas[abs] = entry
	return entry, nil
}

type jsonNumberConverter struct {
	typ     avro.Type
	logical avro.LogicalType
}

func (c jsonNumberConverter) Type() avro.Type {
	return c.typ
}

func (c jsonNumberConverter) LogicalType() avro.LogicalType {
	return c.logical
}

func (c jsonNumberConverter) EncodeTypeConvert(value any, _ avro.Schema) (any, error) {
	number, ok := value.(json.Number)
	if !ok {
		return value, nil
	}
	return convertJSONNumber(number, c.typ)
}

func (jsonNumberConverter) DecodeTypeConvert(value any, _ avro.Schema) (any, error) {
	return value, nil
}

type jsonNumberUnionConverter struct{}

func (jsonNumberUnionConverter) Type() avro.Type {
	return avro.Union
}

func (jsonNumberUnionConverter) LogicalType() avro.LogicalType {
	return ""
}

func (jsonNumberUnionConverter) EncodeTypeConvert(value any, schema avro.Schema) (any, error) {
	number, ok := value.(json.Number)
	if !ok {
		return value, nil
	}
	union, ok := schema.(*avro.UnionSchema)
	if !ok {
		return value, nil
	}

	var lastErr error
	for _, candidate := range union.Types() {
		switch candidate.Type() {
		case avro.Int, avro.Long, avro.Float, avro.Double:
			converted, err := convertJSONNumber(number, candidate.Type())
			if err != nil {
				lastErr = err
				continue
			}
			return map[string]any{avroSchemaTypeName(candidate): converted}, nil
		}
	}
	if lastErr != nil {
		return nil, lastErr
	}
	return value, nil
}

func (jsonNumberUnionConverter) DecodeTypeConvert(value any, _ avro.Schema) (any, error) {
	return value, nil
}

func avroSchemaTypeName(schema avro.Schema) string {
	name := string(schema.Type())
	if logical, ok := schema.(avro.LogicalTypeSchema); ok && logical.Logical() != nil {
		name += "." + string(logical.Logical().Type())
	}
	return name
}

func convertJSONNumber(number json.Number, typ avro.Type) (any, error) {
	switch typ {
	case avro.Int:
		value, err := strconv.ParseInt(number.String(), 10, 32)
		if err != nil {
			return nil, fmt.Errorf("%q is not a valid Avro int: %w", number, err)
		}
		return int(value), nil
	case avro.Long:
		value, err := strconv.ParseInt(number.String(), 10, 64)
		if err != nil {
			return nil, fmt.Errorf("%q is not a valid Avro long: %w", number, err)
		}
		return value, nil
	case avro.Float:
		value, err := strconv.ParseFloat(number.String(), 32)
		if err != nil || math.IsInf(value, 0) {
			if err == nil {
				err = errors.New("value overflows float32")
			}
			return nil, fmt.Errorf("%q is not a valid Avro float: %w", number, err)
		}
		return float32(value), nil
	case avro.Double:
		value, err := strconv.ParseFloat(number.String(), 64)
		if err != nil || math.IsInf(value, 0) {
			if err == nil {
				err = errors.New("value overflows float64")
			}
			return nil, fmt.Errorf("%q is not a valid Avro double: %w", number, err)
		}
		return value, nil
	default:
		return number, nil
	}
}

func buildDecodeSchemas(reader avro.Schema) []decodeSchema {
	schemas := []decodeSchema{{schema: reader}}
	record, ok := reader.(*avro.RecordSchema)
	if !ok {
		return schemas
	}

	fields := record.Fields()
	compat := avro.NewSchemaCompatibility()
	for end := len(fields) - 1; end >= 0 && fields[end].HasDefault(); end-- {
		writerFields, err := cloneFields(fields[:end])
		if err != nil {
			break
		}
		writer, err := avro.NewRecordSchema(record.Name(), record.Namespace(), writerFields, avro.WithAliases(record.Aliases()))
		if err != nil {
			break
		}
		resolved, err := compat.Resolve(reader, writer)
		if err != nil {
			break
		}
		schemas = append(schemas, decodeSchema{
			schema: resolved,
			notice: fmt.Sprintf(
				"Applied Avro defaults for missing trailing fields: %s",
				strings.Join(fieldNames(fields[end:]), ", "),
			),
		})
	}
	return schemas
}

func fieldNames(fields []*avro.Field) []string {
	names := make([]string, 0, len(fields))
	for _, field := range fields {
		names = append(names, field.Name())
	}
	return names
}

func cloneFields(fields []*avro.Field) ([]*avro.Field, error) {
	out := make([]*avro.Field, 0, len(fields))
	for _, field := range fields {
		opts := []avro.SchemaOption{
			avro.WithAliases(field.Aliases()),
			avro.WithOrder(field.Order()),
		}
		if field.HasDefault() {
			opts = append(opts, avro.WithDefault(field.Default()))
		}
		next, err := avro.NewField(field.Name(), field.Type(), opts...)
		if err != nil {
			return nil, err
		}
		out = append(out, next)
	}
	return out, nil
}

func decodeJSON(entry *schemaEntry, payload []byte, label string, opts DecodeOptions) (decodeResult, bool, error) {
	decoded, ok, err := decodeJSONWithSchema(entry.decodeSchemas[0], payload, label, opts)
	if ok || !errors.Is(err, io.EOF) {
		return decoded, ok, err
	}

	if !opts.ApplyTrailingFieldDefaults {
		return decodeResult{}, false, err
	}
	for _, schema := range entry.decodeSchemas[1:] {
		fallback, fallbackOK, fallbackErr := decodeJSONWithSchema(schema, payload, label, opts)
		if fallbackOK && fallback.trailing == 0 {
			return fallback, true, nil
		}
		if fallbackErr != nil && err == nil {
			err = fallbackErr
		}
	}
	return decodeResult{}, false, err
}

func decodeJSONWithSchema(s decodeSchema, payload []byte, label string, opts DecodeOptions) (decodeResult, bool, error) {
	reader := &exactPayloadReader{data: payload}
	decoder := avro.NewDecoderForSchema(s.schema, reader)

	var decoded any
	if err := decoder.Decode(&decoded); err != nil {
		return decodeResult{}, false, fmt.Errorf("%s: %w", label, err)
	}

	displayJSON, err := marshalDecodedJSON(label, decoded)
	if err != nil {
		return decodeResult{}, false, err
	}

	tail := payload[reader.offset:]
	if len(tail) > 0 && !opts.AllowTrailingBytes {
		return decodeResult{}, false, fmt.Errorf("%s: trailing bytes after avro payload: %d", label, len(tail))
	}

	detailJSON := displayJSON
	if len(tail) > 0 {
		withTail := attachTrailingBytes(decoded, tail)
		detailJSON, err = marshalDecodedJSON(label, withTail)
		if err != nil {
			return decodeResult{}, false, err
		}
	}

	return decodeResult{
		display:  displayJSON,
		detail:   detailJSON,
		notice:   s.notice,
		trailing: len(payload) - reader.offset,
	}, true, nil
}

func marshalDecodedJSON(label string, decoded any) (string, error) {
	out, err := json.Marshal(decoded)
	if err != nil {
		return "", fmt.Errorf("%s: marshal decoded json: %w", label, err)
	}
	return string(out), nil
}

type exactPayloadReader struct {
	data   []byte
	offset int
}

func (r *exactPayloadReader) Read(p []byte) (int, error) {
	if r.offset >= len(r.data) {
		return 0, io.EOF
	}
	if len(p) == 0 {
		return 0, nil
	}
	p[0] = r.data[r.offset]
	r.offset++
	return 1, nil
}

func attachTrailingBytes(decoded any, tail []byte) any {
	meta := map[string]any{
		"base64": base64.StdEncoding.EncodeToString(tail),
		"length": len(tail),
	}
	if utf8.Valid(tail) {
		meta["utf8"] = string(tail)
	}

	if obj, ok := decoded.(map[string]any); ok {
		obj["_topicconsole"] = map[string]any{
			"avroTrailingBytes": meta,
		}
		return obj
	}

	return map[string]any{
		"_topicconsole": map[string]any{
			"avroTrailingBytes": meta,
		},
		"value": decoded,
	}
}
