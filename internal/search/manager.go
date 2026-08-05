package search

import (
	"context"
	"fmt"
	"sync"

	"github.com/google/uuid"
	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/schema"
)

// Manager owns all active search sessions and handles their lifecycle.
type Manager struct {
	mu              sync.RWMutex
	sessions        map[string]*SearchSession
	profileSessions map[string][]string // profileID -> []sessionID
	ctx             context.Context
	emit            EmitFunc
}

// NewManager creates a Manager. ctx is the application-level context.
func NewManager(ctx context.Context, emit EmitFunc) *Manager {
	return &Manager{
		sessions:        make(map[string]*SearchSession),
		profileSessions: make(map[string][]string),
		ctx:             ctx,
		emit:            emit,
	}
}

// StartSearch starts a new search session and returns the session ID.
func (m *Manager) StartSearch(p profile.Profile, authToken string, req SearchRequest, codec *schema.Codec, schemaPath string, onDecodeMiss func(reason string)) (string, error) {
	sessionID := uuid.NewString()
	cfg := p.EffectivePulsarConfig()
	s, err := newSearchSession(m.ctx, sessionID, cfg.ServiceURL, authToken, req, codec, schemaPath, onDecodeMiss, m.emit)
	if err != nil {
		return "", fmt.Errorf("start search: %w", err)
	}

	m.mu.Lock()
	m.sessions[sessionID] = s
	m.profileSessions[p.ID] = append(m.profileSessions[p.ID], sessionID)
	m.mu.Unlock()

	return sessionID, nil
}

// Stop cancels a search session and removes it from the registry.
func (m *Manager) Stop(sessionID string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if s, ok := m.sessions[sessionID]; ok {
		s.Stop()
		delete(m.sessions, sessionID)
	}
}

// StopProfile stops all search sessions for the given profile ID.
func (m *Manager) StopProfile(profileID string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	for _, sid := range m.profileSessions[profileID] {
		if s, ok := m.sessions[sid]; ok {
			s.Stop()
			delete(m.sessions, sid)
		}
	}
	delete(m.profileSessions, profileID)
}

// StopAll cancels all active search sessions.
func (m *Manager) StopAll() {
	m.mu.Lock()
	defer m.mu.Unlock()
	for id, s := range m.sessions {
		s.Stop()
		delete(m.sessions, id)
	}
	m.profileSessions = make(map[string][]string)
}
