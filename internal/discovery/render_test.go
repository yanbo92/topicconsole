package discovery

import (
	"strings"
	"testing"
)

func TestRenderExpressionSupportsConnectorNamespaces(t *testing.T) {
	connector, err := parseConnector(dockerPulsarConnector, "docker-pulsar.hcl")
	if err != nil {
		t.Fatalf("parseConnector() error = %v", err)
	}
	inputs, err := connector.resolveInputs(nil)
	if err != nil {
		t.Fatalf("resolveInputs() error = %v", err)
	}
	state := map[string]any{
		"brokerPort": "16650",
		"adminPort":  "18082",
		"adminToken": "secret",
	}

	portsCommand, err := renderExpression(connector.Steps[0].Command, connector, inputs, state, "")
	if err != nil {
		t.Fatalf("render port command: %v", err)
	}
	if !strings.Contains(portsCommand, "docker inspect --format") || !strings.Contains(portsCommand, "pulsar") {
		t.Fatalf("port command = %q", portsCommand)
	}

	tokenCommand, err := renderExpression(connector.Steps[1].Command, connector, inputs, state, "")
	if err != nil {
		t.Fatalf("render token command: %v", err)
	}
	if tokenCommand != "docker exec 'pulsar' cat /pulsar/tokens/admin-token" {
		t.Fatalf("token command = %q", tokenCommand)
	}

	serviceURL, err := renderExpression(connector.Outputs.Profile.Pulsar.ServiceURL, connector, inputs, state, "")
	if err != nil {
		t.Fatalf("render service URL: %v", err)
	}
	if serviceURL != "pulsar://localhost:16650" {
		t.Fatalf("service URL = %q", serviceURL)
	}

	ctx, err := connectorEvalContext(connector, inputs, state, "")
	if err != nil {
		t.Fatalf("connectorEvalContext() error = %v", err)
	}
	if ctx.Variables["state"].Type().HasAttribute("containerName") {
		t.Fatal("resolved input containerName leaked into state namespace")
	}

	token, err := renderExpression(connector.Outputs.Profile.Token, connector, inputs, state, "")
	if err != nil {
		t.Fatalf("render state token expression: %v", err)
	}
	if token != "secret" {
		t.Fatalf("state token expression result = %q", token)
	}
}

func TestRenderExpressionReportsMissingStateAttribute(t *testing.T) {
	connector, err := parseConnector(dockerPulsarConnector, "docker-pulsar.hcl")
	if err != nil {
		t.Fatalf("parseConnector() error = %v", err)
	}
	inputs, err := connector.resolveInputs(nil)
	if err != nil {
		t.Fatalf("resolveInputs() error = %v", err)
	}
	_, err = renderExpression(connector.Outputs.Profile.Pulsar.ServiceURL, connector, inputs, nil, "")
	if err == nil || !strings.Contains(err.Error(), "brokerPort") || !strings.Contains(err.Error(), "docker-pulsar.hcl") {
		t.Fatalf("error = %v, want missing attribute and source filename", err)
	}
}
