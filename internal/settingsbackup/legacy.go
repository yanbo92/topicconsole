package settingsbackup

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"strings"

	"github.com/yanbo92/topicconsole/internal/apperr"
	"github.com/yanbo92/topicconsole/internal/profile"
)

// Document is the legacy settings backup envelope.
type Document struct {
	Connections []Connection `json:"connections"`
}

// ImportPlan separates profiles that can be imported from existing-ID conflicts.
type ImportPlan struct {
	Connections []Connection
	Skipped     int
}

// Connection contains one exported profile and optional embedded certificate data.
type Connection struct {
	profile.Profile
	CACertPEM     string `json:"caCertPEM,omitempty"`
	ClientCertPEM string `json:"clientCertPEM,omitempty"`
	ClientKeyPEM  string `json:"clientKeyPEM,omitempty"`
}

type legacyDocument struct {
	Connections *[]Connection `json:"connections"`
}

// DecodeLegacy decodes and validates one legacy settings backup document.
func DecodeLegacy(data []byte) (Document, error) {
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()

	var decoded legacyDocument
	if err := decoder.Decode(&decoded); err != nil {
		return Document{}, invalidSettings(fmt.Sprintf("invalid JSON: %v", err))
	}
	var trailing any
	if err := decoder.Decode(&trailing); err != io.EOF {
		if err == nil {
			return Document{}, invalidSettings("multiple JSON values")
		}
		return Document{}, invalidSettings(fmt.Sprintf("invalid trailing JSON: %v", err))
	}
	if decoded.Connections == nil {
		return Document{}, invalidSettings("connections is required")
	}

	document := Document{Connections: *decoded.Connections}
	if err := validateIdentities(&document); err != nil {
		return Document{}, err
	}
	return document, nil
}

// PlanImport keeps existing local profiles authoritative and returns only new
// profiles for the import transaction.
func PlanImport(document Document, existing []profile.Profile) ImportPlan {
	existingIDs := make(map[string]struct{}, len(existing))
	for _, existingProfile := range existing {
		existingIDs[existingProfile.ID] = struct{}{}
	}

	plan := ImportPlan{Connections: make([]Connection, 0, len(document.Connections))}
	for _, connection := range document.Connections {
		if _, exists := existingIDs[connection.ID]; exists {
			plan.Skipped++
			continue
		}
		plan.Connections = append(plan.Connections, connection)
	}
	return plan
}

func validateIdentities(document *Document) error {
	profileIDs := make(map[string]struct{}, len(document.Connections))
	for i := range document.Connections {
		connection := &document.Connections[i]
		connection.ID = strings.TrimSpace(connection.ID)
		connection.Name = strings.TrimSpace(connection.Name)
		if connection.ID == "" {
			return invalidSettings(fmt.Sprintf("connection %d ID is required", i+1))
		}
		if connection.Name == "" {
			return invalidSettings(fmt.Sprintf("connection %q name is required", connection.ID))
		}
		if _, exists := profileIDs[connection.ID]; exists {
			return invalidSettings(fmt.Sprintf("duplicate connection ID %q", connection.ID))
		}
		profileIDs[connection.ID] = struct{}{}

		credentialIDs := make(map[string]struct{}, len(connection.Credentials))
		for credentialIndex := range connection.Credentials {
			credential := &connection.Credentials[credentialIndex]
			credential.ID = strings.TrimSpace(credential.ID)
			if credential.ID == "" {
				return invalidSettings(fmt.Sprintf("connection %q credential %d ID is required", connection.ID, credentialIndex+1))
			}
			if _, exists := credentialIDs[credential.ID]; exists {
				return invalidSettings(fmt.Sprintf("connection %q has duplicate credential ID %q", connection.ID, credential.ID))
			}
			credentialIDs[credential.ID] = struct{}{}
		}

		connection.ActiveCredentialID = strings.TrimSpace(connection.ActiveCredentialID)
		if connection.ActiveCredentialID != "" {
			if _, exists := credentialIDs[connection.ActiveCredentialID]; !exists {
				return invalidSettings(fmt.Sprintf(
					"connection %q selects missing credential ID %q",
					connection.ID,
					connection.ActiveCredentialID,
				))
			}
		}
	}
	return nil
}

func invalidSettings(reason string) error {
	return apperr.Validation("settings backup", reason)
}
