package settingsbackup

import (
	"errors"
	"testing"

	"pulsardesk/internal/apperr"
)

func TestDecodeLegacyAcceptsEmptyConnections(t *testing.T) {
	document, err := DecodeLegacy([]byte(`{"connections":[]}`))
	if err != nil {
		t.Fatalf("DecodeLegacy() error = %v", err)
	}
	if len(document.Connections) != 0 {
		t.Fatalf("connections = %#v, want empty", document.Connections)
	}
}

func TestDecodeLegacyNormalizesIdentitiesAndPreservesData(t *testing.T) {
	document, err := DecodeLegacy([]byte(`{
  "connections": [{
    "id": " conn-1 ",
    "name": " Local ",
    "pulsar": {"serviceURL": "pulsar://localhost:6650"},
    "auth": {"mode": "TOKEN"},
    "tls": {"enabled": true},
    "credentials": [{"id": " cred-1 ", "name": "Admin", "auth": {"mode": "TOKEN"}}],
    "activeCredentialID": " cred-1 ",
    "caCertPEM": "test certificate data"
  }]
}`))
	if err != nil {
		t.Fatalf("DecodeLegacy() error = %v", err)
	}
	if len(document.Connections) != 1 {
		t.Fatalf("connections = %#v", document.Connections)
	}
	connection := document.Connections[0]
	if connection.ID != "conn-1" || connection.Name != "Local" {
		t.Fatalf("connection identity = %q, %q", connection.ID, connection.Name)
	}
	if len(connection.Credentials) != 1 || connection.Credentials[0].ID != "cred-1" {
		t.Fatalf("credentials = %#v", connection.Credentials)
	}
	if connection.ActiveCredentialID != "cred-1" {
		t.Fatalf("active credential ID = %q", connection.ActiveCredentialID)
	}
	if connection.Pulsar.ServiceURL != "pulsar://localhost:6650" || connection.CACertPEM != "test certificate data" {
		t.Fatalf("connection data was not preserved: %#v", connection)
	}
}

func TestDecodeLegacyRejectsInvalidDocuments(t *testing.T) {
	tests := []struct {
		name string
		data string
	}{
		{name: "empty input", data: ``},
		{name: "malformed JSON", data: `{"connections":`},
		{name: "missing connections", data: `{}`},
		{name: "null connections", data: `{"connections":null}`},
		{name: "unknown top level field", data: `{"connections":[],"version":1}`},
		{name: "unknown connection field", data: `{"connections":[{"id":"conn-1","name":"One","unknown":true}]}`},
		{name: "unknown nested field", data: `{"connections":[{"id":"conn-1","name":"One","pulsar":{"unknown":true}}]}`},
		{name: "trailing value", data: `{"connections":[]} {}`},
		{name: "trailing garbage", data: `{"connections":[]} nope`},
		{name: "missing profile ID", data: `{"connections":[{"name":"One"}]}`},
		{name: "missing profile name", data: `{"connections":[{"id":"conn-1","name":" "}]}`},
		{name: "duplicate profile ID", data: `{"connections":[{"id":"conn-1","name":"One"},{"id":" conn-1 ","name":"Duplicate"}]}`},
		{name: "empty credential ID", data: `{"connections":[{"id":"conn-1","name":"One","credentials":[{"id":" "}]}]}`},
		{name: "duplicate credential ID", data: `{"connections":[{"id":"conn-1","name":"One","credentials":[{"id":"cred-1"},{"id":" cred-1 "}]}]}`},
		{name: "missing selected credential", data: `{"connections":[{"id":"conn-1","name":"One","activeCredentialID":"cred-1"}]}`},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if _, err := DecodeLegacy([]byte(tt.data)); !errors.Is(err, apperr.ErrValidation) {
				t.Fatalf("DecodeLegacy() error = %v, want validation error", err)
			}
		})
	}
}
