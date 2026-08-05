package discovery

import (
	"fmt"
	"log/slog"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/schema"
)

type Manager struct {
	mu               sync.Mutex
	sourceMutationMu sync.Mutex
	connectors       map[string]Connector
	connectorsDir    string
	store            *profile.Store
	codec            *schema.Codec
	previews         map[string]cachedPreview
	refresh          map[string]cachedRefresh
	emit             func(string, any)
	schemaBaseDir    string
}

func NewManager(store *profile.Store, codec *schema.Codec, emit func(string, any)) (*Manager, error) {
	storeDir := filepath.Dir(store.Path())
	connectorsDir := ConnectorsDir(storeDir)
	if err := EnsureSeeded(connectorsDir); err != nil {
		slog.Warn("failed to seed discovery connectors", "err", err)
	}
	connectors, err := LoadConnectors(connectorsDir)
	if err != nil {
		return nil, err
	}
	byID := make(map[string]Connector, len(connectors))
	for _, connector := range connectors {
		byID[connector.ID] = connector
	}
	return &Manager{
		connectors:    byID,
		connectorsDir: connectorsDir,
		store:         store,
		codec:         codec,
		previews:      make(map[string]cachedPreview),
		refresh:       make(map[string]cachedRefresh),
		emit:          emit,
		schemaBaseDir: storeDir,
	}, nil
}

// progress emits a live step event for the UI run log. It is a no-op when the
// manager has no emitter (e.g. in tests).
func (m *Manager) progress(p StepProgress) {
	if m.emit != nil {
		m.emit("discovery:progress", p)
	}
}

// snippet trims and caps a command's output for display in the run log.
func snippet(s string) string {
	s = strings.TrimSpace(s)
	const max = 500
	if len(s) > max {
		return s[:max] + "…"
	}
	return s
}

// stepOutput returns a display snippet of a step's stdout, empty for sensitive
// steps so secrets such as tokens never reach the UI.
func stepOutput(sensitive bool, s string) string {
	if sensitive {
		return ""
	}
	return snippet(s)
}

func (m *Manager) ListConnectors() []ConnectorInfo {
	m.mu.Lock()
	defer m.mu.Unlock()
	out := make([]ConnectorInfo, 0, len(m.connectors))
	for _, connector := range m.connectors {
		out = append(out, connector.Info())
	}
	slices.SortFunc(out, func(a, b ConnectorInfo) int { return strings.Compare(a.ID, b.ID) })
	return out
}

func (m *Manager) Run(req RunConnectorRequest) (Preview, error) {
	connector, err := m.connector(req.ConnectorID)
	if err != nil {
		return Preview{}, err
	}
	resolvedInputs, err := connector.resolveInputs(req.Inputs)
	if err != nil {
		return Preview{}, err
	}
	runner, closeRunner, sshAuth, err := newConnectorRunner(connector, resolvedInputs, req.SSH, nil)
	if err != nil {
		return Preview{}, err
	}
	defer closeRunner()
	return m.runWithRunner(connector, resolvedInputs, runner, sshAuth)
}

func (m *Manager) Save(previewID string) (profile.Profile, error) {
	m.mu.Lock()
	cached, ok := m.previews[previewID]
	if ok {
		delete(m.previews, previewID)
	}
	m.mu.Unlock()
	if !ok {
		return profile.Profile{}, fmt.Errorf("discovery preview not found")
	}
	if err := moveSchemaDir(cached.tempSchemaDir, cached.finalSchemaDir); err != nil {
		return profile.Profile{}, err
	}
	saved, err := m.store.Create(cached.profile)
	if err != nil {
		return profile.Profile{}, err
	}
	return saved, nil
}

func (m *Manager) RunRefresh(req RefreshRequest) (RefreshPreview, error) {
	current, err := m.store.Get(req.ProfileID)
	if err != nil {
		return RefreshPreview{}, err
	}
	if current.Discovery == nil {
		return RefreshPreview{}, fmt.Errorf("profile has no discovery metadata")
	}
	connector, err := m.connector(current.Discovery.ConnectorID)
	if err != nil {
		return RefreshPreview{}, err
	}
	inputs := make(map[string]string, len(current.Discovery.Inputs)+len(req.Inputs))
	for k, v := range current.Discovery.Inputs {
		inputs[k] = v
	}
	for k, v := range req.Inputs {
		if strings.TrimSpace(v) != "" {
			inputs[k] = v
		}
	}
	resolvedInputs, err := connector.resolveInputs(inputs)
	if err != nil {
		return RefreshPreview{}, err
	}
	scopes := normalizeScopes(req.Scopes)
	runner, closeRunner, sshAuth, err := newConnectorRunner(connector, resolvedInputs, req.SSH, current.Discovery.SSH)
	if err != nil {
		return RefreshPreview{}, err
	}
	defer closeRunner()
	discovered, err := m.executeConnector(connector, resolvedInputs, runner, scopes, current, sshAuth)
	if err != nil {
		return RefreshPreview{}, err
	}

	next := *current
	next.Discovery = discoveryMetadata(connector, resolvedInputs, sshAuth)
	var diffs []Diff
	if slices.Contains(scopes, RefreshCredentials) {
		diffs = append(diffs, tokenDiff("token", current.Token, discovered.profile.Token))
	}
	if slices.Contains(scopes, RefreshEndpoints) {
		diffs = append(diffs,
			valueDiff("serviceURL", current.EffectivePulsarConfig().ServiceURL, discovered.profile.EffectivePulsarConfig().ServiceURL),
			valueDiff("adminURL", current.EffectivePulsarConfig().AdminURL, discovered.profile.EffectivePulsarConfig().AdminURL),
		)
	}
	if slices.Contains(scopes, RefreshSchemas) {
		diffs = append(diffs, Diff{Field: "schemas", State: changedState(len(current.AvroSchemas), len(discovered.profile.AvroSchemas))})
	} else {
		discovered.tempSchemaDir = ""
		discovered.finalSchemaDir = ""
	}
	next = discovered.profile

	id := uuid.NewString()
	preview := RefreshPreview{
		ID:          id,
		ProfileID:   current.ID,
		ConnectorID: connector.ID,
		Scopes:      scopes,
		Diffs:       diffs,
		Warnings:    discovered.warnings,
	}
	m.mu.Lock()
	m.refresh[id] = cachedRefresh{
		preview:        preview,
		nextProfile:    next,
		tempSchemaDir:  discovered.tempSchemaDir,
		finalSchemaDir: discovered.finalSchemaDir,
	}
	m.mu.Unlock()
	return preview, nil
}

func (m *Manager) ApplyRefresh(refreshID string) (profile.Profile, error) {
	m.mu.Lock()
	cached, ok := m.refresh[refreshID]
	if ok {
		delete(m.refresh, refreshID)
	}
	m.mu.Unlock()
	if !ok {
		return profile.Profile{}, fmt.Errorf("discovery refresh not found")
	}
	if err := moveSchemaDir(cached.tempSchemaDir, cached.finalSchemaDir); err != nil {
		return profile.Profile{}, err
	}
	if err := m.store.Update(cached.nextProfile); err != nil {
		return profile.Profile{}, err
	}
	return cached.nextProfile, nil
}

func (m *Manager) connector(id string) (Connector, error) {
	m.mu.Lock()
	defer m.mu.Unlock()
	connector, ok := m.connectors[id]
	if !ok {
		return Connector{}, fmt.Errorf("connector %q not found", id)
	}
	return connector, nil
}

type executedConnector struct {
	profile        profile.Profile
	previewMaps    []SchemaMapInfo
	warnings       []string
	tempSchemaDir  string
	finalSchemaDir string
}

func (m *Manager) runWithRunner(connector Connector, inputs map[string]string, runner commandRunner, sshAuth *profile.DiscoverySSHAuth) (Preview, error) {
	executed, err := m.executeConnector(connector, inputs, runner, nil, nil, sshAuth)
	if err != nil {
		return Preview{}, err
	}
	id := uuid.NewString()
	preview := Preview{
		ID:              id,
		ConnectorID:     connector.ID,
		ConnectorName:   connector.Name,
		ProfileName:     executed.profile.Name,
		ServiceURL:      executed.profile.EffectivePulsarConfig().ServiceURL,
		AdminURL:        executed.profile.EffectivePulsarConfig().AdminURL,
		Credentials:     credentialInfo(executed.profile.Credentials),
		SchemaCount:     len(executed.profile.AvroSchemas),
		SchemaMappings:  firstSchemaMaps(executed.previewMaps, 10),
		Warnings:        executed.warnings,
		DiscoveryInputs: inputs,
	}
	m.mu.Lock()
	m.previews[id] = cachedPreview{
		preview:        preview,
		profile:        executed.profile,
		tempSchemaDir:  executed.tempSchemaDir,
		finalSchemaDir: executed.finalSchemaDir,
	}
	m.mu.Unlock()
	return preview, nil
}

func (m *Manager) executeConnector(connector Connector, inputs map[string]string, runner commandRunner, scopes []string, base *profile.Profile, sshAuth *profile.DiscoverySSHAuth) (executedConnector, error) {
	profileID := uuid.NewString()
	state := make(map[string]any, 8)
	state["profileId"] = profileID
	sensitive := make(map[string]bool)

	for _, step := range connector.Steps {
		if !stepMatchesScopes(step, scopes) {
			continue
		}
		command, err := renderExpression(step.Command, connector, inputs, state, "")
		if err != nil {
			return executedConnector{}, fmt.Errorf("step %s render: %w", step.ID, err)
		}
		if strings.TrimSpace(command) == "" {
			return executedConnector{}, fmt.Errorf("step %s render: command is empty", step.ID)
		}
		m.progress(StepProgress{Step: step.ID, Command: command, Status: "running"})
		stdout, stderr, err := runner.Run(command)
		if err != nil {
			slog.Warn("discovery step failed", "step", step.ID, "command", command, "err", err, "stderr", stderr)
			m.progress(StepProgress{Step: step.ID, Command: command, Status: "error", Output: snippet(stderr)})
			return executedConnector{}, fmt.Errorf("step %s: %w%s", step.ID, err, formatRunOutput(stderr))
		}
		m.progress(StepProgress{Step: step.ID, Command: command, Status: "done", Output: stepOutput(step.Parse.Sensitive, stdout)})
		values, flags, err := parseStepOutput(step.Parse, stdout)
		if err != nil {
			return executedConnector{}, fmt.Errorf("step %s parse: %w", step.ID, err)
		}
		for k, v := range values {
			state[k] = v
		}
		for k, v := range flags {
			sensitive[k] = v
		}
	}

	var p profile.Profile
	var err error
	if base == nil {
		p, err = buildProfile(connector, inputs, state, profileID, sshAuth)
		if err != nil {
			return executedConnector{}, err
		}
	} else {
		p = *base
		p.Discovery = discoveryMetadata(connector, inputs, sshAuth)
		if slices.Contains(scopes, RefreshCredentials) {
			if err := applyProfileCredentials(&p, connector, inputs, state); err != nil {
				return executedConnector{}, err
			}
		}
		if slices.Contains(scopes, RefreshEndpoints) {
			if err := applyProfileEndpoints(&p, connector, inputs, state); err != nil {
				return executedConnector{}, err
			}
		}
	}

	var warnings []string
	var previewMaps []SchemaMapInfo
	var tempSchemaDir, finalSchemaDir string
	if (base == nil || slices.Contains(scopes, RefreshSchemas)) && connector.SchemaCopy != nil && connector.Outputs.SchemaMappings.From != "" {
		files, ok := stringSliceValue(state[connector.Outputs.SchemaMappings.From])
		if !ok {
			return executedConnector{}, fmt.Errorf("schema mapping source %q is not a string list", connector.Outputs.SchemaMappings.From)
		}
		temp, err := os.MkdirTemp("", "topicconsole-discovery-*")
		if err != nil {
			return executedConnector{}, fmt.Errorf("create temp schema dir: %w", err)
		}
		tempSchemaDir = temp
		target, err := renderExpression(connector.SchemaCopy.TargetDir, connector, inputs, state, "")
		if err != nil {
			return executedConnector{}, fmt.Errorf("schema target render: %w", err)
		}
		finalSchemaDir, err = m.finalSchemaPath(target)
		if err != nil {
			return executedConnector{}, err
		}
		if err := m.fetchSchemaFiles(connector, inputs, state, files, tempSchemaDir, runner); err != nil {
			return executedConnector{}, err
		}
		tempMaps, mapWarnings, err := buildSchemaMappings(files, connector.Outputs.SchemaMappings, tempSchemaDir, m.codec)
		if err != nil {
			return executedConnector{}, err
		}
		finalMaps := make([]profile.AvroSchemaMapping, 0, len(tempMaps))
		previewMaps = make([]SchemaMapInfo, 0, len(tempMaps))
		for _, mapping := range tempMaps {
			schemaPath := schemaMappingPath(target, finalSchemaDir, mapping.Filename)
			finalMaps = append(finalMaps, profile.AvroSchemaMapping{
				TopicPattern: mapping.TopicPattern,
				SchemaPath:   schemaPath,
			})
			previewMaps = append(previewMaps, SchemaMapInfo{
				Filename:     mapping.Filename,
				TopicPattern: mapping.TopicPattern,
				SchemaPath:   schemaPath,
			})
		}
		p.AvroSchemas = finalMaps
		warnings = append(warnings, mapWarnings...)
	}

	_ = sensitive
	return executedConnector{
		profile:        p,
		previewMaps:    previewMaps,
		warnings:       warnings,
		tempSchemaDir:  tempSchemaDir,
		finalSchemaDir: finalSchemaDir,
	}, nil
}

func buildProfile(connector Connector, inputs map[string]string, state map[string]any, profileID string, sshAuth *profile.DiscoverySSHAuth) (profile.Profile, error) {
	name, err := renderExpression(connector.Outputs.Profile.Name, connector, inputs, state, "")
	if err != nil {
		return profile.Profile{}, fmt.Errorf("profile name: %w", err)
	}
	p := profile.Profile{
		ID:               profileID,
		Name:             name,
		TopicGroups:      []profile.TopicGroup{},
		PinnedTopics:     []string{},
		CustomTenants:    []string{},
		CustomNamespaces: []string{},
		AvroSchemas:      []profile.AvroSchemaMapping{},
		Discovery:        discoveryMetadata(connector, inputs, sshAuth),
	}
	if err := applyProfileEndpoints(&p, connector, inputs, state); err != nil {
		return profile.Profile{}, err
	}
	if err := applyProfileCredentials(&p, connector, inputs, state); err != nil {
		return profile.Profile{}, err
	}
	return p, nil
}

func applyProfileEndpoints(p *profile.Profile, connector Connector, inputs map[string]string, state map[string]any) error {
	serviceURL, err := renderExpression(connector.Outputs.Profile.Pulsar.ServiceURL, connector, inputs, state, "")
	if err != nil {
		return fmt.Errorf("service url: %w", err)
	}
	adminURL, err := renderExpression(connector.Outputs.Profile.Pulsar.AdminURL, connector, inputs, state, "")
	if err != nil {
		return fmt.Errorf("admin url: %w", err)
	}
	p.Pulsar = profile.PulsarConfig{ServiceURL: serviceURL, AdminURL: adminURL}
	return nil
}

func applyProfileCredentials(p *profile.Profile, connector Connector, inputs map[string]string, state map[string]any) error {
	token, err := renderExpression(connector.Outputs.Profile.Token, connector, inputs, state, "")
	if err != nil {
		return fmt.Errorf("profile token: %w", err)
	}
	existingIDs := make(map[string]string, len(p.Credentials))
	for _, existing := range p.Credentials {
		if existing.Name != "" {
			existingIDs[existing.Name] = existing.ID
		}
	}
	creds := make([]profile.NamedCredential, 0, len(connector.Outputs.Profile.Credentials))
	activeCredentialID := ""
	for _, c := range connector.Outputs.Profile.Credentials {
		credToken, err := renderExpression(c.Token, connector, inputs, state, "")
		if err != nil {
			return fmt.Errorf("credential token: %w", err)
		}
		adminToken := ""
		if !expressionMissing(c.AdminToken) {
			adminToken, err = renderExpression(c.AdminToken, connector, inputs, state, "")
			if err != nil {
				return fmt.Errorf("credential admin token: %w", err)
			}
		}
		cred := profile.NamedCredential{
			ID:            uuid.NewString(),
			Name:          c.Name,
			Auth:          profile.AuthConfig{Mode: c.Auth.Mode},
			Token:         credToken,
			AdminAuthMode: c.AdminAuthMode,
			AdminAuth:     profile.AuthConfig{Mode: c.AdminAuth.Mode},
			AdminToken:    adminToken,
		}
		if cred.AdminAuthMode == "" {
			cred.AdminAuthMode = profile.AdminAuthSame
		}
		if existingID := existingIDs[cred.Name]; existingID != "" {
			cred.ID = existingID
		}
		if activeCredentialID == "" {
			activeCredentialID = cred.ID
		}
		creds = append(creds, cred)
	}
	p.Auth = profile.AuthConfig{Mode: connector.Outputs.Profile.Auth.Mode}
	p.Token = token
	p.Credentials = creds
	p.ActiveCredentialID = activeCredentialID
	return nil
}

// formatRunOutput appends a trimmed, length-capped copy of stderr to an error
// message so command failures surface what the remote actually printed instead
// of a bare exit status.
func formatRunOutput(stderr string) string {
	stderr = strings.TrimSpace(stderr)
	if stderr == "" {
		return ""
	}
	const max = 1000
	if len(stderr) > max {
		stderr = stderr[:max] + "…"
	}
	return "\n" + stderr
}

// fetchSchemaFiles populates tempDir with the schema files listed in files.
// Two connector modes are supported: a single streamed archive (SchemaCopy.Command,
// expected to be a tar on stdout) or a per-file fetch (SchemaCopy.PerFileCommand,
// evaluated once per file with schema_file.name). The per-file mode targets containers
// that have no tar/find but do have cat. Progress is emitted per command.
func (m *Manager) fetchSchemaFiles(connector Connector, inputs map[string]string, state map[string]any, files []string, tempDir string, runner commandRunner) error {
	switch {
	case !expressionMissing(connector.SchemaCopy.PerFileCommand):
		for _, file := range files {
			command, err := renderExpression(connector.SchemaCopy.PerFileCommand, connector, inputs, state, file)
			if err != nil {
				return fmt.Errorf("schema fetch %s render: %w", file, err)
			}
			if strings.TrimSpace(command) == "" {
				return fmt.Errorf("schema fetch %s render: command is empty", file)
			}
			m.progress(StepProgress{Step: "schema:" + file, Command: command, Status: "running"})
			data, stderr, err := runner.RunStream(command)
			if err != nil {
				slog.Warn("discovery schema fetch failed", "file", file, "command", command, "err", err, "stderr", stderr)
				m.progress(StepProgress{Step: "schema:" + file, Command: command, Status: "error", Output: snippet(stderr)})
				return fmt.Errorf("schema fetch %s: %w%s", file, err, formatRunOutput(stderr))
			}
			path := filepath.Join(tempDir, filepath.Base(file))
			if err := os.WriteFile(path, data, 0o600); err != nil {
				return fmt.Errorf("write schema %s: %w", file, err)
			}
			m.progress(StepProgress{Step: "schema:" + file, Command: command, Status: "done", Output: snippet(string(data))})
		}
	case !expressionMissing(connector.SchemaCopy.Command):
		command, err := renderExpression(connector.SchemaCopy.Command, connector, inputs, state, "")
		if err != nil {
			return fmt.Errorf("schema copy render: %w", err)
		}
		if strings.TrimSpace(command) == "" {
			return fmt.Errorf("schema copy render: command is empty")
		}
		m.progress(StepProgress{Step: "schema:archive", Command: command, Status: "running"})
		data, stderr, err := runner.RunStream(command)
		if err != nil {
			slog.Warn("discovery schema copy failed", "command", command, "err", err, "stderr", stderr)
			m.progress(StepProgress{Step: "schema:archive", Command: command, Status: "error", Output: snippet(stderr)})
			return fmt.Errorf("schema copy: %w%s", err, formatRunOutput(stderr))
		}
		if err := extractTar(data, tempDir); err != nil {
			return err
		}
		m.progress(StepProgress{Step: "schema:archive", Command: command, Status: "done"})
	}
	return nil
}

func (m *Manager) finalSchemaPath(target string) (string, error) {
	if filepath.IsAbs(target) {
		return filepath.Clean(target), nil
	}
	dir := strings.TrimSpace(m.schemaBaseDir)
	if strings.TrimSpace(dir) == "" || dir == "." {
		return "", fmt.Errorf("profile store path is required for relative schema target")
	}
	return filepath.Join(dir, filepath.Clean(target)), nil
}

func schemaMappingPath(target, finalDir, filename string) string {
	if filepath.IsAbs(target) {
		return filepath.Join(finalDir, filename)
	}
	return filepath.Join(filepath.Clean(target), filename)
}

func discoverySSHAuth(auth SSHAuth) *profile.DiscoverySSHAuth {
	mode := strings.TrimSpace(auth.Mode)
	if mode == "" {
		mode = "password"
	}
	out := &profile.DiscoverySSHAuth{Mode: mode}
	switch mode {
	case "password":
		out.Password = auth.Password
	case "privateKey":
		out.PrivateKeyPath = strings.TrimSpace(auth.PrivateKeyPath)
		out.Passphrase = auth.Passphrase
	default:
		return nil
	}
	if out.Password == "" && out.PrivateKeyPath == "" && out.Passphrase == "" {
		return nil
	}
	return out
}

func mergeSSHAuth(req SSHAuth, saved *profile.DiscoverySSHAuth) SSHAuth {
	if saved == nil {
		return req
	}
	mode := strings.TrimSpace(req.Mode)
	if mode == "" {
		mode = saved.Mode
	}
	if mode == "" {
		mode = "password"
	}
	out := SSHAuth{
		Mode:           mode,
		Password:       req.Password,
		PrivateKeyPath: req.PrivateKeyPath,
		Passphrase:     req.Passphrase,
	}
	switch mode {
	case "password":
		if out.Password == "" && saved.Mode == "password" {
			out.Password = saved.Password
		}
	case "privateKey":
		if strings.TrimSpace(out.PrivateKeyPath) == "" && saved.Mode == "privateKey" {
			out.PrivateKeyPath = saved.PrivateKeyPath
		}
		if out.Passphrase == "" && saved.Mode == "privateKey" {
			out.Passphrase = saved.Passphrase
		}
	}
	return out
}

func discoveryMetadata(connector Connector, inputs map[string]string, sshAuth *profile.DiscoverySSHAuth) *profile.DiscoveryMetadata {
	clean := make(map[string]string, len(inputs))
	for k, v := range inputs {
		clean[k] = v
	}
	return &profile.DiscoveryMetadata{
		ConnectorID: connector.ID,
		Inputs:      clean,
		SSH:         sshAuth,
		LastRunAt:   time.Now().UTC().Format(time.RFC3339),
	}
}

func credentialInfo(creds []profile.NamedCredential) []CredentialInfo {
	out := make([]CredentialInfo, 0, len(creds))
	for _, c := range creds {
		status := "missing"
		if strings.TrimSpace(c.Token) != "" {
			status = "discovered"
		}
		out = append(out, CredentialInfo{Name: c.Name, TokenStatus: status})
	}
	return out
}

func firstSchemaMaps(mappings []SchemaMapInfo, n int) []SchemaMapInfo {
	if len(mappings) <= n {
		return mappings
	}
	return mappings[:n]
}

func normalizeScopes(scopes []string) []string {
	if len(scopes) == 0 {
		return []string{RefreshCredentials, RefreshEndpoints, RefreshSchemas}
	}
	out := make([]string, 0, len(scopes))
	for _, scope := range scopes {
		switch scope {
		case RefreshCredentials, RefreshEndpoints, RefreshSchemas:
			if !slices.Contains(out, scope) {
				out = append(out, scope)
			}
		}
	}
	return out
}

func tokenDiff(field, old, next string) Diff {
	return Diff{Field: field, State: valueState(old, next)}
}

func valueDiff(field, old, next string) Diff {
	return Diff{Field: field, State: valueState(old, next)}
}

func valueState(old, next string) string {
	if old == next {
		return "unchanged"
	}
	if old == "" && next != "" {
		return "added"
	}
	if old != "" && next == "" {
		return "removed"
	}
	return "changed"
}

func changedState(old, next int) string {
	if old == next {
		return "unchanged"
	}
	return "changed"
}

func stepMatchesScopes(step Step, scopes []string) bool {
	if len(scopes) == 0 || len(step.Scopes) == 0 {
		return true
	}
	for _, scope := range scopes {
		if slices.Contains(step.Scopes, scope) {
			return true
		}
	}
	return false
}
