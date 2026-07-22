package discovery

import (
	"fmt"

	"github.com/hashicorp/hcl/v2"
	"github.com/hashicorp/hcl/v2/gohcl"
	"github.com/zclconf/go-cty/cty"
)

func renderExpression(expr hcl.Expression, connector Connector, inputs map[string]string, state map[string]any, schemaFilename string) (string, error) {
	if expressionMissing(expr) {
		return "", fmt.Errorf("missing expression")
	}
	ctx, err := connectorEvalContext(connector, inputs, state, schemaFilename)
	if err != nil {
		return "", err
	}
	var out string
	diags := gohcl.DecodeExpression(expr, ctx, &out)
	if diags.HasErrors() {
		return "", fmt.Errorf("%s", diags.Error())
	}
	return out, nil
}

func connectorEvalContext(connector Connector, inputs map[string]string, state map[string]any, schemaFilename string) (*hcl.EvalContext, error) {
	inputValues := make(map[string]cty.Value, len(connector.Inputs))
	for name := range connector.Inputs {
		inputValues[name] = cty.StringVal(inputs[name])
	}
	stateValues := make(map[string]cty.Value, len(state))
	for name, raw := range state {
		value, err := toCtyValue(raw)
		if err != nil {
			return nil, fmt.Errorf("state %s: %w", name, err)
		}
		stateValues[name] = value
	}
	variables := map[string]cty.Value{
		"input": objectValue(inputValues),
		"state": objectValue(stateValues),
		"connector": cty.ObjectVal(map[string]cty.Value{
			"id":   cty.StringVal(connector.ID),
			"name": cty.StringVal(connector.Name),
		}),
	}
	if schemaFilename != "" {
		variables["schema_file"] = cty.ObjectVal(map[string]cty.Value{"name": cty.StringVal(schemaFilename)})
	}
	return &hcl.EvalContext{Variables: variables}, nil
}

func objectValue(values map[string]cty.Value) cty.Value {
	if len(values) == 0 {
		return cty.EmptyObjectVal
	}
	return cty.ObjectVal(values)
}

func toCtyValue(value any) (cty.Value, error) {
	switch value := value.(type) {
	case nil:
		return cty.NullVal(cty.DynamicPseudoType), nil
	case string:
		return cty.StringVal(value), nil
	case bool:
		return cty.BoolVal(value), nil
	case int:
		return cty.NumberIntVal(int64(value)), nil
	case int64:
		return cty.NumberIntVal(value), nil
	case float64:
		return cty.NumberFloatVal(value), nil
	case []string:
		if len(value) == 0 {
			return cty.ListValEmpty(cty.String), nil
		}
		items := make([]cty.Value, len(value))
		for i, item := range value {
			items[i] = cty.StringVal(item)
		}
		return cty.ListVal(items), nil
	case []any:
		if len(value) == 0 {
			return cty.EmptyTupleVal, nil
		}
		items := make([]cty.Value, len(value))
		for i, item := range value {
			converted, err := toCtyValue(item)
			if err != nil {
				return cty.NilVal, err
			}
			items[i] = converted
		}
		return cty.TupleVal(items), nil
	default:
		return cty.NilVal, fmt.Errorf("unsupported value type %T", value)
	}
}
