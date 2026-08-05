package discovery

import (
	_ "embed"
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"sort"
	"strings"

	"github.com/hashicorp/hcl/v2"
	"github.com/hashicorp/hcl/v2/gohcl"
	"github.com/hashicorp/hcl/v2/hclparse"
	"github.com/zclconf/go-cty/cty"
)

//go:embed connectors/docker-pulsar.hcl
var dockerPulsarConnector []byte

// bundledConnector pairs an embedded connector's id and on-disk filename with its bytes.
type bundledConnector struct {
	id       string
	filename string
	data     []byte
}

// bundledConnectors is the source of truth for shipped connectors. They seed the
// user-writable connectors directory on first run and act as a fallback for any
// connector id that is missing from disk.
var bundledConnectors = []bundledConnector{
	{id: "docker-pulsar", filename: "docker-pulsar.hcl", data: dockerPulsarConnector},
}

type Connector struct {
	ID          string
	Name        string
	Runtime     string
	Inputs      map[string]ConnectorInput
	Steps       []Step
	SchemaCopy  *SchemaCopy
	Outputs     Outputs
	sourceLabel string
}

type ConnectorInput struct {
	Required bool
	Ask      bool
	Default  string
}

type Step struct {
	ID      string
	Command hcl.Expression
	Scopes  []string
	Parse   Parse
}

type Parse struct {
	Type      string
	Field     string
	Sensitive bool
	Fields    map[string]string
	Pattern   string
}

type SchemaCopy struct {
	Command        hcl.Expression
	PerFileCommand hcl.Expression
	TargetDir      hcl.Expression
}

type Outputs struct {
	Profile        ProfileOutput
	SchemaMappings SchemaMappingsOutput
}

type ProfileOutput struct {
	Name        hcl.Expression
	Pulsar      PulsarOutput
	Auth        AuthOutput
	Token       hcl.Expression
	Credentials []CredentialOutput
}

type PulsarOutput struct {
	ServiceURL hcl.Expression
	AdminURL   hcl.Expression
}

type AuthOutput struct {
	Mode string
}

type CredentialOutput struct {
	Name          string
	Auth          AuthOutput
	Token         hcl.Expression
	AdminAuthMode string
	AdminAuth     AuthOutput
	AdminToken    hcl.Expression
}

type SchemaMappingsOutput struct {
	From          string
	FilenameRegex string
	TopicPattern  string
}

type connectorConfig struct {
	ID         string           `hcl:"id"`
	Name       string           `hcl:"name,optional"`
	Runtime    string           `hcl:"runtime,optional"`
	Inputs     []inputBlock     `hcl:"input,block"`
	Steps      []stepBlock      `hcl:"step,block"`
	SchemaCopy *schemaCopyBlock `hcl:"schema_copy,block"`
	Outputs    outputsBlock     `hcl:"outputs,block"`
}

type inputBlock struct {
	Name     string `hcl:"name,label"`
	Required bool   `hcl:"required,optional"`
	Ask      bool   `hcl:"ask,optional"`
	Default  string `hcl:"default,optional"`
}

type stepBlock struct {
	ID      string         `hcl:"id,label"`
	Scopes  []string       `hcl:"scopes,optional"`
	Command hcl.Expression `hcl:"command"`
	Parse   parseBlock     `hcl:"parse,block"`
}

type parseBlock struct {
	Type      string            `hcl:"type,label"`
	Field     string            `hcl:"field,optional"`
	Sensitive bool              `hcl:"sensitive,optional"`
	Fields    map[string]string `hcl:"fields,optional"`
	Pattern   string            `hcl:"pattern,optional"`
}

type schemaCopyBlock struct {
	Command        hcl.Expression `hcl:"command"`
	PerFileCommand hcl.Expression `hcl:"per_file_command"`
	TargetDir      hcl.Expression `hcl:"target_dir"`
}

type outputsBlock struct {
	Profile        profileOutputBlock        `hcl:"profile,block"`
	SchemaMappings schemaMappingsOutputBlock `hcl:"schema_mappings,block"`
}

type profileOutputBlock struct {
	Name        hcl.Expression          `hcl:"name"`
	Pulsar      pulsarOutputBlock       `hcl:"pulsar,block"`
	Auth        authOutputBlock         `hcl:"auth,block"`
	Token       hcl.Expression          `hcl:"token"`
	Credentials []credentialOutputBlock `hcl:"credential,block"`
}

type pulsarOutputBlock struct {
	ServiceURL hcl.Expression `hcl:"service_url"`
	AdminURL   hcl.Expression `hcl:"admin_url"`
}

type authOutputBlock struct {
	Mode string `hcl:"mode"`
}

type credentialOutputBlock struct {
	Name          string           `hcl:"name,label"`
	Auth          authOutputBlock  `hcl:"auth,block"`
	Token         hcl.Expression   `hcl:"token"`
	AdminAuthMode string           `hcl:"admin_auth_mode,optional"`
	AdminAuth     *authOutputBlock `hcl:"admin_auth,block"`
	AdminToken    hcl.Expression   `hcl:"admin_token"`
}

type schemaMappingsOutputBlock struct {
	From          string `hcl:"from"`
	FilenameRegex string `hcl:"filename_regex"`
	TopicPattern  string `hcl:"topic_pattern"`
}

// ConnectorsDir returns the connectors directory that sits next to the connections
// config file (the active .topicconsole.json).
func ConnectorsDir(connDir string) string {
	return filepath.Join(connDir, "connectors")
}

// hasConnectorSource reports whether dir contains at least one .hcl file. It is
// the single gate shared by EnsureSeeded and LoadConnectors so seeding and loading
// agree on whether the user already keeps their own connector sources. The file is
// not parsed; a broken .hcl still counts as a user source.
func hasConnectorSource(dir string) (bool, error) {
	entries, err := os.ReadDir(dir)
	if os.IsNotExist(err) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	for _, entry := range entries {
		if !entry.IsDir() && strings.HasSuffix(entry.Name(), ".hcl") {
			return true, nil
		}
	}
	return false, nil
}

// EnsureSeeded writes the bundled connectors to the connectors directory only when
// it holds no connector sources yet. If the user already keeps any .hcl file there,
// seeding is skipped so we never drop our built-in connectors alongside theirs.
func EnsureSeeded(connectorsDir string) error {
	if err := os.MkdirAll(connectorsDir, 0o755); err != nil {
		return fmt.Errorf("create connectors dir: %w", err)
	}
	hasSource, err := hasConnectorSource(connectorsDir)
	if err != nil {
		return fmt.Errorf("read connectors dir: %w", err)
	}
	if hasSource {
		return nil
	}
	for _, b := range bundledConnectors {
		path := filepath.Join(connectorsDir, b.filename)
		if err := os.WriteFile(path, b.data, 0o644); err != nil {
			return fmt.Errorf("seed connector %s: %w", path, err)
		}
	}
	return nil
}

// LoadConnectors loads HCL connectors from the connectors directory. It falls back
// to the bundled connectors only while the directory holds no .hcl sources of its
// own; once the user keeps any .hcl there, built-ins are never offered alongside
// theirs. This mirrors EnsureSeeded's gate (hasConnectorSource) so seeding and
// loading stay consistent. On-disk connectors always take precedence over bundled ones.
func LoadConnectors(connectorsDir string) ([]Connector, error) {
	byID := make(map[string]Connector)
	order := make([]string, 0)

	diskConnectors, err := loadConnectorDir(connectorsDir)
	if err != nil {
		return nil, err
	}
	for _, connector := range diskConnectors {
		if _, ok := byID[connector.ID]; !ok {
			byID[connector.ID] = connector
			order = append(order, connector.ID)
		}
	}
	hasSource, err := hasConnectorSource(connectorsDir)
	if err != nil {
		return nil, fmt.Errorf("read connectors dir: %w", err)
	}
	if !hasSource {
		for _, b := range bundledConnectors {
			if _, ok := byID[b.id]; ok {
				continue
			}
			connector, err := parseConnector(b.data, "bundled:"+b.filename)
			if err != nil {
				return nil, err
			}
			byID[b.id] = connector
			order = append(order, b.id)
		}
	}

	connectors := make([]Connector, 0, len(order))
	for _, id := range order {
		connectors = append(connectors, byID[id])
	}
	sort.SliceStable(connectors, func(i, j int) bool { return connectors[i].ID < connectors[j].ID })
	return connectors, nil
}

func loadConnectorDir(dir string) ([]Connector, error) {
	entries, err := os.ReadDir(dir)
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("read connectors dir: %w", err)
	}
	var connectors []Connector
	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".hcl") {
			continue
		}
		path := filepath.Join(dir, entry.Name())
		data, err := os.ReadFile(path)
		if err != nil {
			slog.Warn("failed to read discovery connector; skipping", "path", path, "err", err)
			continue
		}
		connector, err := parseConnector(data, path)
		if err != nil {
			slog.Warn("failed to parse discovery connector; skipping", "path", path, "err", err)
			continue
		}
		connectors = append(connectors, connector)
	}
	return connectors, nil
}

func parseConnector(data []byte, source string) (Connector, error) {
	connector, diags, semanticErr := decodeConnector(data, source)
	if diags.HasErrors() {
		return Connector{}, fmt.Errorf("parse connector %s: %s", source, diags.Error())
	}
	if semanticErr != nil {
		return Connector{}, semanticErr
	}
	return connector, nil
}

// decodeConnector retains native HCL diagnostics for editor consumers while
// keeping semantic validation separate for errors that do not have an HCL
// source range.
func decodeConnector(data []byte, source string) (Connector, hcl.Diagnostics, error) {
	parser := hclparse.NewParser()
	file, diags := parser.ParseHCL(data, source)
	if diags.HasErrors() {
		return Connector{}, diags, nil
	}
	var config connectorConfig
	decodeDiags := gohcl.DecodeBody(file.Body, nil, &config)
	diags = append(diags, decodeDiags...)
	if decodeDiags.HasErrors() {
		return Connector{}, diags, nil
	}

	connector := Connector{
		ID:          config.ID,
		Name:        config.Name,
		Runtime:     config.Runtime,
		Inputs:      make(map[string]ConnectorInput, len(config.Inputs)),
		Steps:       make([]Step, 0, len(config.Steps)),
		SchemaCopy:  convertSchemaCopy(config.SchemaCopy),
		Outputs:     convertOutputs(config.Outputs),
		sourceLabel: source,
	}
	for _, input := range config.Inputs {
		if _, exists := connector.Inputs[input.Name]; exists {
			return connector, diags, fmt.Errorf("connector %s has duplicate input %q", connector.ID, input.Name)
		}
		connector.Inputs[input.Name] = ConnectorInput{Required: input.Required, Ask: input.Ask, Default: input.Default}
	}
	stepIDs := make(map[string]struct{}, len(config.Steps))
	for _, step := range config.Steps {
		if _, exists := stepIDs[step.ID]; exists {
			return connector, diags, fmt.Errorf("connector %s has duplicate step %q", connector.ID, step.ID)
		}
		stepIDs[step.ID] = struct{}{}
		connector.Steps = append(connector.Steps, Step{
			ID:      step.ID,
			Command: step.Command,
			Scopes:  step.Scopes,
			Parse: Parse{
				Type:      step.Parse.Type,
				Field:     step.Parse.Field,
				Sensitive: step.Parse.Sensitive,
				Fields:    step.Parse.Fields,
				Pattern:   step.Parse.Pattern,
			},
		})
	}
	if err := validateConnector(&connector); err != nil {
		return connector, diags, err
	}
	return connector, diags, nil
}

func convertSchemaCopy(config *schemaCopyBlock) *SchemaCopy {
	if config == nil {
		return nil
	}
	return &SchemaCopy{Command: config.Command, PerFileCommand: config.PerFileCommand, TargetDir: config.TargetDir}
}

func convertOutputs(config outputsBlock) Outputs {
	credentials := make([]CredentialOutput, 0, len(config.Profile.Credentials))
	for _, credential := range config.Profile.Credentials {
		adminAuth := AuthOutput{}
		if credential.AdminAuth != nil {
			adminAuth.Mode = credential.AdminAuth.Mode
		}
		credentials = append(credentials, CredentialOutput{
			Name:          credential.Name,
			Auth:          AuthOutput{Mode: credential.Auth.Mode},
			Token:         credential.Token,
			AdminAuthMode: credential.AdminAuthMode,
			AdminAuth:     adminAuth,
			AdminToken:    credential.AdminToken,
		})
	}
	return Outputs{
		Profile: ProfileOutput{
			Name: config.Profile.Name,
			Pulsar: PulsarOutput{
				ServiceURL: config.Profile.Pulsar.ServiceURL,
				AdminURL:   config.Profile.Pulsar.AdminURL,
			},
			Auth:        AuthOutput{Mode: config.Profile.Auth.Mode},
			Token:       config.Profile.Token,
			Credentials: credentials,
		},
		SchemaMappings: SchemaMappingsOutput{
			From:          config.SchemaMappings.From,
			FilenameRegex: config.SchemaMappings.FilenameRegex,
			TopicPattern:  config.SchemaMappings.TopicPattern,
		},
	}
}

func validateConnector(connector *Connector) error {
	if connector.ID == "" {
		return fmt.Errorf("connector %s missing id", connector.sourceLabel)
	}
	if connector.Name == "" {
		connector.Name = connector.ID
	}
	if connector.Runtime == "" {
		connector.Runtime = "ssh"
	}
	if connector.Runtime != "ssh" && connector.Runtime != "local" {
		return fmt.Errorf("connector %s runtime %q is not supported", connector.ID, connector.Runtime)
	}
	for _, step := range connector.Steps {
		if step.ID == "" || expressionMissing(step.Command) || expressionStaticallyBlank(step.Command) {
			return fmt.Errorf("connector %s has invalid step", connector.ID)
		}
		if err := validateParse(step.Parse); err != nil {
			return fmt.Errorf("connector %s step %s: %w", connector.ID, step.ID, err)
		}
	}
	for name, spec := range connector.Inputs {
		if spec.Required && strings.TrimSpace(spec.Default) == "" && !spec.Ask {
			return fmt.Errorf("connector %s input %s is required but not user-facing and has no default", connector.ID, name)
		}
	}
	if connector.SchemaCopy != nil {
		hasArchive := !expressionMissing(connector.SchemaCopy.Command)
		hasPerFile := !expressionMissing(connector.SchemaCopy.PerFileCommand)
		if hasArchive == hasPerFile {
			return fmt.Errorf("connector %s schema_copy must set exactly one of command or per_file_command", connector.ID)
		}
		if expressionMissing(connector.SchemaCopy.TargetDir) {
			return fmt.Errorf("connector %s schema_copy missing target_dir", connector.ID)
		}
	}
	if expressionMissing(connector.Outputs.Profile.Name) || expressionMissing(connector.Outputs.Profile.Pulsar.ServiceURL) || expressionMissing(connector.Outputs.Profile.Pulsar.AdminURL) || expressionMissing(connector.Outputs.Profile.Token) {
		return fmt.Errorf("connector %s has incomplete profile outputs", connector.ID)
	}
	credentialNames := make(map[string]struct{}, len(connector.Outputs.Profile.Credentials))
	for _, credential := range connector.Outputs.Profile.Credentials {
		if credential.Name == "" || expressionMissing(credential.Token) {
			return fmt.Errorf("connector %s has invalid credential output", connector.ID)
		}
		if _, exists := credentialNames[credential.Name]; exists {
			return fmt.Errorf("connector %s has duplicate credential %q", connector.ID, credential.Name)
		}
		credentialNames[credential.Name] = struct{}{}
	}
	return nil
}

func validateParse(parse Parse) error {
	switch parse.Type {
	case "text", "lines":
		if parse.Field == "" {
			return fmt.Errorf("%s parse missing field", parse.Type)
		}
	case "regex":
		if parse.Field == "" || parse.Pattern == "" {
			return fmt.Errorf("regex parse requires field and pattern")
		}
	case "json":
		if len(parse.Fields) == 0 {
			return fmt.Errorf("json parse missing fields")
		}
	default:
		return fmt.Errorf("unsupported parse type %q", parse.Type)
	}
	return nil
}

func expressionMissing(expr hcl.Expression) bool {
	if expr == nil {
		return true
	}
	value, diags := expr.Value(nil)
	return !diags.HasErrors() && value.IsNull()
}

func expressionStaticallyBlank(expr hcl.Expression) bool {
	if expr == nil {
		return false
	}
	value, diags := expr.Value(nil)
	if diags.HasErrors() || !value.IsKnown() || value.IsNull() || value.Type() != cty.String {
		return false
	}
	return strings.TrimSpace(value.AsString()) == ""
}

func (r Connector) Info() ConnectorInfo {
	inputs := make([]ConnectorInputInfo, 0, len(r.Inputs))
	for name, spec := range r.Inputs {
		inputs = append(inputs, ConnectorInputInfo{Name: name, Required: spec.Required, Ask: spec.Ask, Default: spec.Default})
	}
	sort.Slice(inputs, func(i, j int) bool { return inputs[i].Name < inputs[j].Name })
	return ConnectorInfo{ID: r.ID, Name: r.Name, Runtime: r.Runtime, Inputs: inputs}
}

func (r Connector) resolveInputs(input map[string]string) (map[string]string, error) {
	resolved := make(map[string]string, len(r.Inputs))
	for name, spec := range r.Inputs {
		value := strings.TrimSpace(input[name])
		if value == "" {
			value = spec.Default
		}
		if spec.Required && strings.TrimSpace(value) == "" {
			return nil, fmt.Errorf("input %s is required", name)
		}
		resolved[name] = value
	}
	for name, value := range input {
		if _, ok := resolved[name]; !ok {
			resolved[name] = strings.TrimSpace(value)
		}
	}
	return resolved, nil
}
