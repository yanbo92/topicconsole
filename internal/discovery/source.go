package discovery

import (
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"

	"github.com/hashicorp/hcl/v2"
)

var replaceConnectorSource = atomicReplaceConnectorSource

// ListConnectorSources lists on-disk HCL files independently of the active
// connector map so malformed sources remain visible and repairable.
func (m *Manager) ListConnectorSources() ([]ConnectorSourceInfo, error) {
	entries, err := os.ReadDir(m.connectorsDir)
	if err != nil {
		return nil, fmt.Errorf("read connectors dir: %w", err)
	}

	sources := make([]ConnectorSourceInfo, 0, len(entries))
	for _, entry := range entries {
		filename := entry.Name()
		if entry.IsDir() || !strings.HasSuffix(filename, ".hcl") {
			continue
		}
		info, infoErr := entry.Info()
		if infoErr != nil || !info.Mode().IsRegular() {
			detail := "Only regular files are supported for connector sources."
			if infoErr != nil {
				detail = infoErr.Error()
			}
			sources = append(sources, ConnectorSourceInfo{
				Filename: filename,
				Bundled:  isBundledConnector(filename),
				Diagnostics: []ConnectorDiagnostic{sourceDiagnostic(
					"Unable to read connector",
					detail,
				)},
			})
			continue
		}
		data, err := os.ReadFile(filepath.Join(m.connectorsDir, filename))
		if err != nil {
			sources = append(sources, ConnectorSourceInfo{
				Filename: filename,
				Bundled:  isBundledConnector(filename),
				Diagnostics: []ConnectorDiagnostic{sourceDiagnostic(
					"Unable to read connector",
					err.Error(),
				)},
			})
			continue
		}
		sources = append(sources, connectorSourceInfo(filename, data))
	}
	slices.SortFunc(sources, func(a, b ConnectorSourceInfo) int {
		return strings.Compare(a.Filename, b.Filename)
	})
	return sources, nil
}

func (m *Manager) ReadConnectorSource(filename string) (ConnectorSource, error) {
	path, err := m.connectorSourcePath(filename)
	if err != nil {
		return ConnectorSource{}, err
	}
	info, err := os.Lstat(path)
	if err != nil {
		return ConnectorSource{}, fmt.Errorf("stat connector source %s: %w", filename, err)
	}
	if !info.Mode().IsRegular() {
		return ConnectorSource{}, fmt.Errorf("connector source %s is not a regular file", filename)
	}
	data, err := os.ReadFile(path)
	if err != nil {
		return ConnectorSource{}, fmt.Errorf("read connector source %s: %w", filename, err)
	}
	return ConnectorSource{
		Filename: filename,
		Source:   string(data),
		Bundled:  isBundledConnector(filename),
	}, nil
}

// ValidateConnectorSource validates editor text without reading or mutating
// disk and without changing the active connector map.
func (m *Manager) ValidateConnectorSource(req ValidateConnectorSourceRequest) ConnectorValidation {
	if err := validateConnectorFilename(req.Filename); err != nil {
		return ConnectorValidation{
			Diagnostics: []ConnectorDiagnostic{sourceDiagnostic("Invalid connector filename", err.Error())},
		}
	}
	return validateConnectorSource(req.Filename, []byte(req.Source))
}

func (m *Manager) SaveConnectorSource(req SaveConnectorSourceRequest) (ConnectorSourceInfo, error) {
	path, err := m.connectorSourcePath(req.Filename)
	if err != nil {
		return ConnectorSourceInfo{}, err
	}
	validation := validateConnectorSource(req.Filename, []byte(req.Source))
	if !validation.Valid {
		return ConnectorSourceInfo{}, invalidSourceError(req.Filename, validation.Diagnostics)
	}
	m.sourceMutationMu.Lock()
	defer m.sourceMutationMu.Unlock()
	if err := writeConnectorSourceAtomic(path, []byte(req.Source)); err != nil {
		return ConnectorSourceInfo{}, fmt.Errorf("save connector source %s: %w", req.Filename, err)
	}
	if err := m.reloadConnectors(); err != nil {
		return ConnectorSourceInfo{}, fmt.Errorf("reload connectors after saving %s: %w", req.Filename, err)
	}
	return connectorSourceInfo(req.Filename, []byte(req.Source)), nil
}

func (m *Manager) RestoreConnectorSource(filename string) (ConnectorSourceInfo, error) {
	path, err := m.connectorSourcePath(filename)
	if err != nil {
		return ConnectorSourceInfo{}, err
	}
	bundled, ok := bundledConnectorByFilename(filename)
	if !ok {
		return ConnectorSourceInfo{}, fmt.Errorf("connector source %s is not bundled", filename)
	}
	m.sourceMutationMu.Lock()
	defer m.sourceMutationMu.Unlock()
	if err := writeConnectorSourceAtomic(path, bundled.data); err != nil {
		return ConnectorSourceInfo{}, fmt.Errorf("restore connector source %s: %w", filename, err)
	}
	if err := m.reloadConnectors(); err != nil {
		return ConnectorSourceInfo{}, fmt.Errorf("reload connectors after restoring %s: %w", filename, err)
	}
	return connectorSourceInfo(filename, bundled.data), nil
}

func (m *Manager) reloadConnectors() error {
	connectors, err := LoadConnectors(m.connectorsDir)
	if err != nil {
		return err
	}
	next := make(map[string]Connector, len(connectors))
	for _, connector := range connectors {
		next[connector.ID] = connector
	}
	m.mu.Lock()
	m.connectors = next
	m.mu.Unlock()
	return nil
}

func (m *Manager) connectorSourcePath(filename string) (string, error) {
	if err := validateConnectorFilename(filename); err != nil {
		return "", err
	}
	return filepath.Join(m.connectorsDir, filename), nil
}

func validateConnectorFilename(filename string) error {
	if filename == "" {
		return fmt.Errorf("connector filename is required")
	}
	if filepath.Base(filename) != filename || strings.ContainsAny(filename, `/\\`) {
		return fmt.Errorf("connector filename must be a basename")
	}
	if filepath.Ext(filename) != ".hcl" {
		return fmt.Errorf("connector filename must end in .hcl")
	}
	return nil
}

func connectorSourceInfo(filename string, data []byte) ConnectorSourceInfo {
	validation := validateConnectorSource(filename, data)
	return ConnectorSourceInfo{
		Filename:    filename,
		ID:          validation.ID,
		Name:        validation.Name,
		Valid:       validation.Valid,
		Bundled:     isBundledConnector(filename),
		Diagnostics: validation.Diagnostics,
	}
}

func validateConnectorSource(filename string, data []byte) ConnectorValidation {
	connector, hclDiags, semanticErr := decodeConnector(data, filename)
	diagnostics := connectorDiagnostics(hclDiags)
	if semanticErr != nil {
		diagnostics = append(diagnostics, sourceDiagnostic("Invalid connector", semanticErr.Error()))
	}
	return ConnectorValidation{
		Valid:       !hclDiags.HasErrors() && semanticErr == nil,
		ID:          connector.ID,
		Name:        connector.Name,
		Diagnostics: diagnostics,
	}
}

func connectorDiagnostics(diags hcl.Diagnostics) []ConnectorDiagnostic {
	if len(diags) == 0 {
		return []ConnectorDiagnostic{}
	}
	out := make([]ConnectorDiagnostic, 0, len(diags))
	for _, diag := range diags {
		severity := "error"
		if diag.Severity == hcl.DiagWarning {
			severity = "warning"
		}
		converted := ConnectorDiagnostic{
			Severity: severity,
			Summary:  diag.Summary,
			Detail:   diag.Detail,
		}
		if diag.Subject != nil {
			converted.StartLine = diag.Subject.Start.Line
			converted.StartColumn = diag.Subject.Start.Column
			converted.EndLine = diag.Subject.End.Line
			converted.EndColumn = diag.Subject.End.Column
		}
		out = append(out, converted)
	}
	return out
}

func sourceDiagnostic(summary, detail string) ConnectorDiagnostic {
	return ConnectorDiagnostic{Severity: "error", Summary: summary, Detail: detail}
}

func invalidSourceError(filename string, diagnostics []ConnectorDiagnostic) error {
	for _, diagnostic := range diagnostics {
		if diagnostic.Severity == "error" {
			message := diagnostic.Summary
			if diagnostic.Detail != "" {
				message += ": " + diagnostic.Detail
			}
			return fmt.Errorf("connector source %s is invalid: %s", filename, message)
		}
	}
	return fmt.Errorf("connector source %s is invalid", filename)
}

func writeConnectorSourceAtomic(path string, data []byte) error {
	dir := filepath.Dir(path)
	tmp, err := os.CreateTemp(dir, ".connector-*.tmp")
	if err != nil {
		return err
	}
	tmpPath := tmp.Name()
	defer os.Remove(tmpPath)

	if err := tmp.Chmod(0o644); err != nil {
		tmp.Close()
		return err
	}
	if _, err := tmp.Write(data); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Sync(); err != nil {
		tmp.Close()
		return err
	}
	if err := tmp.Close(); err != nil {
		return err
	}
	return replaceConnectorSource(tmpPath, path)
}

func bundledConnectorByFilename(filename string) (bundledConnector, bool) {
	for _, bundled := range bundledConnectors {
		if bundled.filename == filename {
			return bundled, true
		}
	}
	return bundledConnector{}, false
}

func isBundledConnector(filename string) bool {
	_, ok := bundledConnectorByFilename(filename)
	return ok
}
