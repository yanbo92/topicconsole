package discovery

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"

	"github.com/PaesslerAG/jsonpath"
)

func parseStepOutput(parse Parse, stdout string) (map[string]any, map[string]bool, error) {
	switch strings.TrimSpace(parse.Type) {
	case "text":
		if parse.Field == "" {
			return nil, nil, fmt.Errorf("text parse missing field")
		}
		return map[string]any{parse.Field: strings.TrimSpace(stdout)}, sensitiveMap(parse), nil
	case "lines":
		if parse.Field == "" {
			return nil, nil, fmt.Errorf("lines parse missing field")
		}
		lines := make([]string, 0)
		for _, line := range strings.Split(stdout, "\n") {
			line = strings.TrimSpace(line)
			if line != "" {
				lines = append(lines, line)
			}
		}
		return map[string]any{parse.Field: lines}, sensitiveMap(parse), nil
	case "regex":
		return parseRegexOutput(parse, stdout)
	case "json":
		return parseJSONOutput(parse, stdout)
	default:
		return nil, nil, fmt.Errorf("unsupported parse type %q", parse.Type)
	}
}

func sensitiveMap(parse Parse) map[string]bool {
	if !parse.Sensitive || parse.Field == "" {
		return nil
	}
	return map[string]bool{parse.Field: true}
}

func parseRegexOutput(parse Parse, stdout string) (map[string]any, map[string]bool, error) {
	if parse.Pattern == "" {
		return nil, nil, fmt.Errorf("regex parse missing pattern")
	}
	if parse.Field == "" {
		return nil, nil, fmt.Errorf("regex parse missing field")
	}
	re, err := regexp.Compile(parse.Pattern)
	if err != nil {
		return nil, nil, fmt.Errorf("compile regex: %w", err)
	}
	match := re.FindStringSubmatch(stdout)
	if match == nil {
		return nil, nil, fmt.Errorf("regex did not match")
	}
	value := match[0]
	if len(match) > 1 {
		value = match[1]
	}
	return map[string]any{parse.Field: value}, sensitiveMap(parse), nil
}

func parseJSONOutput(parse Parse, stdout string) (map[string]any, map[string]bool, error) {
	if len(parse.Fields) == 0 {
		return nil, nil, fmt.Errorf("json parse missing fields")
	}
	var data any
	if err := json.Unmarshal([]byte(stdout), &data); err != nil {
		return nil, nil, fmt.Errorf("parse json: %w", err)
	}
	out := make(map[string]any, len(parse.Fields))
	for name, expr := range parse.Fields {
		value, err := jsonpath.Get(expr, data)
		if err != nil {
			return nil, nil, fmt.Errorf("json field %s: %w", name, err)
		}
		out[name] = collapseJSONPathValue(value)
	}
	return out, nil, nil
}

func collapseJSONPathValue(value any) any {
	switch v := value.(type) {
	case []any:
		if len(v) == 1 {
			return collapseJSONPathValue(v[0])
		}
		return v
	default:
		return v
	}
}

func stringSliceValue(value any) ([]string, bool) {
	switch v := value.(type) {
	case []string:
		return v, true
	case []any:
		out := make([]string, 0, len(v))
		for _, item := range v {
			s, ok := item.(string)
			if !ok {
				return nil, false
			}
			out = append(out, s)
		}
		return out, true
	default:
		return nil, false
	}
}
