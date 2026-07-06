package schema

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"unicode/utf8"

	"github.com/hamba/avro/v2"
)

// Codec decodes Avro binary payloads using local .avsc files.
type Codec struct {
	mu      sync.Mutex
	schemas map[string]*schemaEntry
}

type schemaEntry struct {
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
	return &Codec{schemas: make(map[string]*schemaEntry)}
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
	entry := &schemaEntry{decodeSchemas: buildDecodeSchemas(s)}
	c.schemas[abs] = entry
	return entry, nil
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
		obj["_pulsardesk"] = map[string]any{
			"avroTrailingBytes": meta,
		}
		return obj
	}

	return map[string]any{
		"_pulsardesk": map[string]any{
			"avroTrailingBytes": meta,
		},
		"value": decoded,
	}
}
