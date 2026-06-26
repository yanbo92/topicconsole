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
	schemas map[string]avro.Schema
}

type decodeResult struct {
	display  string
	detail   string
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
	return &Codec{schemas: make(map[string]avro.Schema)}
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
	schemaPath = strings.TrimSpace(schemaPath)
	if schemaPath == "" || len(raw) == 0 {
		return "", "", false, nil
	}

	s, err := c.load(schemaPath)
	if err != nil {
		return "", "", false, err
	}

	reasons := make([]string, 0, 2)
	var best *decodeResult
	if decoded, ok, err := decodeJSON(s, raw, "bare avro"); ok {
		best = &decoded
		if decoded.trailing == 0 {
			return decoded.display, decoded.detail, true, nil
		}
	} else if err != nil {
		reasons = append(reasons, err.Error())
	}
	if len(raw) >= 5 && raw[0] == 0x00 {
		if decoded, ok, err := decodeJSON(s, raw[5:], "confluent-framed avro"); ok {
			if best == nil || decoded.trailing < best.trailing {
				best = &decoded
			}
			if decoded.trailing == 0 {
				return decoded.display, decoded.detail, true, nil
			}
		} else if err != nil {
			reasons = append(reasons, err.Error())
		}
	}
	if best != nil {
		return best.display, best.detail, true, nil
	}
	return "", "", false, &DecodeMissError{reasons: reasons}
}

// DecodeJSONDetailed decodes raw Avro bytes with schemaPath and preserves the
// first decode-miss reason for diagnostics.
func (c *Codec) DecodeJSONDetailed(schemaPath string, raw []byte) (string, bool, error) {
	display, _, ok, err := c.DecodeValue(schemaPath, raw)
	return display, ok, err
}

func (c *Codec) load(schemaPath string) (avro.Schema, error) {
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
	c.schemas[abs] = s
	return s, nil
}

func decodeJSON(s avro.Schema, payload []byte, label string) (decodeResult, bool, error) {
	reader := &exactPayloadReader{data: payload}
	decoder := avro.NewDecoderForSchema(s, reader)

	var decoded any
	if err := decoder.Decode(&decoded); err != nil {
		return decodeResult{}, false, fmt.Errorf("%s: %w", label, err)
	}

	displayJSON, err := marshalDecodedJSON(label, decoded)
	if err != nil {
		return decodeResult{}, false, err
	}

	detailJSON := displayJSON
	if tail := payload[reader.offset:]; len(tail) > 0 {
		withTail := attachTrailingBytes(decoded, tail)
		detailJSON, err = marshalDecodedJSON(label, withTail)
		if err != nil {
			return decodeResult{}, false, err
		}
	}

	return decodeResult{
		display:  displayJSON,
		detail:   detailJSON,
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
