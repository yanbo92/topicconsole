package discovery

import "github.com/yanbo92/topicconsole/internal/profile"

const (
	RefreshCredentials = "credentials"
	RefreshEndpoints   = "endpoints"
	RefreshSchemas     = "schemas"
)

type ConnectorInfo struct {
	ID      string               `json:"id"`
	Name    string               `json:"name"`
	Runtime string               `json:"runtime"`
	Inputs  []ConnectorInputInfo `json:"inputs"`
}

type ConnectorInputInfo struct {
	Name     string `json:"name"`
	Required bool   `json:"required"`
	Ask      bool   `json:"ask,omitempty"`
	Default  string `json:"default,omitempty"`
}

// ConnectorDiagnostic is a structured HCL or connector-schema diagnostic.
// Source ranges use HCL's one-based line and column coordinates.
type ConnectorDiagnostic struct {
	Severity    string `json:"severity"`
	Summary     string `json:"summary"`
	Detail      string `json:"detail"`
	StartLine   int    `json:"startLine,omitempty"`
	StartColumn int    `json:"startColumn,omitempty"`
	EndLine     int    `json:"endLine,omitempty"`
	EndColumn   int    `json:"endColumn,omitempty"`
}

type ConnectorSourceInfo struct {
	Filename    string                `json:"filename"`
	ID          string                `json:"id,omitempty"`
	Name        string                `json:"name,omitempty"`
	Valid       bool                  `json:"valid"`
	Bundled     bool                  `json:"bundled"`
	Diagnostics []ConnectorDiagnostic `json:"diagnostics,omitempty"`
}

type ConnectorSource struct {
	Filename string `json:"filename"`
	Source   string `json:"source"`
	Bundled  bool   `json:"bundled"`
}

type ValidateConnectorSourceRequest struct {
	Filename string `json:"filename"`
	Source   string `json:"source"`
}

type ConnectorValidation struct {
	Valid       bool                  `json:"valid"`
	ID          string                `json:"id,omitempty"`
	Name        string                `json:"name,omitempty"`
	Diagnostics []ConnectorDiagnostic `json:"diagnostics"`
}

type SaveConnectorSourceRequest struct {
	Filename string `json:"filename"`
	Source   string `json:"source"`
}

type SSHAuth struct {
	Mode           string `json:"mode"` // password | privateKey
	Password       string `json:"password,omitempty"`
	PrivateKeyPath string `json:"privateKeyPath,omitempty"`
	Passphrase     string `json:"passphrase,omitempty"`
}

type RunConnectorRequest struct {
	ConnectorID string            `json:"connectorId"`
	Inputs      map[string]string `json:"inputs"`
	SSH         SSHAuth           `json:"ssh"`
}

type RefreshRequest struct {
	ProfileID string            `json:"profileId"`
	Scopes    []string          `json:"scopes"`
	Inputs    map[string]string `json:"inputs,omitempty"`
	SSH       SSHAuth           `json:"ssh"`
}

type Preview struct {
	ID              string            `json:"id"`
	ConnectorID     string            `json:"connectorId"`
	ConnectorName   string            `json:"connectorName"`
	ProfileName     string            `json:"profileName"`
	ServiceURL      string            `json:"serviceURL"`
	AdminURL        string            `json:"adminURL"`
	Credentials     []CredentialInfo  `json:"credentials"`
	SchemaCount     int               `json:"schemaCount"`
	SchemaMappings  []SchemaMapInfo   `json:"schemaMappings"`
	Warnings        []string          `json:"warnings"`
	DiscoveryInputs map[string]string `json:"discoveryInputs"`
}

type RefreshPreview struct {
	ID          string   `json:"id"`
	ProfileID   string   `json:"profileId"`
	ConnectorID string   `json:"connectorId"`
	Scopes      []string `json:"scopes"`
	Diffs       []Diff   `json:"diffs"`
	Warnings    []string `json:"warnings"`
}

type CredentialInfo struct {
	Name        string `json:"name"`
	TokenStatus string `json:"tokenStatus"`
}

type SchemaMapInfo struct {
	Filename     string `json:"filename"`
	TopicPattern string `json:"topicPattern"`
	SchemaPath   string `json:"schemaPath"`
}

type Diff struct {
	Field string `json:"field"`
	State string `json:"state"` // changed | unchanged | added | removed
}

// StepProgress is emitted via Wails events during a connector run so the UI can show
// a live log of which command is running and what it printed. Output of steps
// marked sensitive is left empty so secrets never reach the frontend.
type StepProgress struct {
	Step    string `json:"step"`
	Command string `json:"command"`
	Status  string `json:"status"` // running | done | error
	Output  string `json:"output,omitempty"`
}

type cachedPreview struct {
	preview        Preview
	profile        profile.Profile
	tempSchemaDir  string
	finalSchemaDir string
}

type cachedRefresh struct {
	preview        RefreshPreview
	nextProfile    profile.Profile
	tempSchemaDir  string
	finalSchemaDir string
}
