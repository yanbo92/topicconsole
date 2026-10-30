package stream

import (
	"context"
	"fmt"
	"log/slog"
	"sync"
	"time"

	"github.com/google/uuid"
	"github.com/yanbo92/topicconsole/internal/apperr"
	"github.com/yanbo92/topicconsole/internal/messagefilter"
	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/schema"
)

const (
	DefaultReceiverQueueSize = 1_000
	MinReceiverQueueSize     = 100
	MaxReceiverQueueSize     = 10_000
)

// ValidateReceiverQueueSize keeps per-session message buffering within a
// memory-safe range controlled by the frontend setting.
func ValidateReceiverQueueSize(size int) error {
	if size < MinReceiverQueueSize || size > MaxReceiverQueueSize {
		return fmt.Errorf("receiver queue size must be between %d and %d", MinReceiverQueueSize, MaxReceiverQueueSize)
	}
	return nil
}

// EmitFunc is a goroutine-safe function that sends an event to the frontend.
type EmitFunc func(eventName string, data any)

// ObserverOpts configures a new observer session.
type ObserverOpts struct {
	// StartPaused waits for the frontend event listener before delivering messages.
	StartPaused bool
	// ReceiverQueueSize bounds broker messages buffered before the reader is consumed.
	ReceiverQueueSize int
	// StartPosition: "latest" (default) | "earliest"
	StartPosition string
	// StartTime, when set, seeks by Pulsar publish time before reading.
	StartTime *time.Time
	// Codec decodes Avro values using SchemaPath when both are set.
	Codec *schema.Codec
	// SchemaPath is the resolved local .avsc path for this topic.
	SchemaPath string
	// DecodeOptions controls compatibility behavior for Avro payloads.
	DecodeOptions *schema.DecodeOptions
	// DecodeMiss is called once when a matched schema cannot decode a message payload.
	DecodeMiss func(reason string)
	// Filter is applied after the message is read and decoded, before it is emitted.
	Filter messagefilter.Filter
}

// ConsumerOpts configures a new Pulsar subscription session.
type ConsumerOpts struct {
	// ReceiverQueueSize bounds broker messages buffered before the consumer is consumed.
	ReceiverQueueSize int
	SubscriptionName  string
	// StartPosition: "latest" (default) | "earliest"
	// Applied only when the subscription cursor has no position yet.
	StartPosition string
	// StartTime, when set, seeks the subscription by Pulsar publish time before receiving.
	StartTime *time.Time
	// Codec decodes Avro values using SchemaPath when both are set.
	Codec *schema.Codec
	// SchemaPath is the resolved local .avsc path for this topic.
	SchemaPath string
	// DecodeOptions controls compatibility behavior for Avro payloads.
	DecodeOptions *schema.DecodeOptions
	// DecodeMiss is called once when a matched schema cannot decode a message payload.
	DecodeMiss func(reason string)
}

type decodedPayload struct {
	display      string
	detail       string
	decodeError  string
	decodeNotice string
}

// Manager owns all active sessions and handles their lifecycle.
type Manager struct {
	mu              sync.RWMutex
	sessions        map[string]Session
	profileSessions map[string][]string // profileID -> []sessionID
	ctx             context.Context
	emit            EmitFunc
}

// NewManager creates a Manager. ctx is the application-level context.
// emit wraps runtime.EventsEmit — must be goroutine-safe.
func NewManager(ctx context.Context, emit EmitFunc) *Manager {
	return &Manager{
		sessions:        make(map[string]Session),
		profileSessions: make(map[string][]string),
		ctx:             ctx,
		emit:            emit,
	}
}

// StartObserver starts a new observer session and returns the session ID.
func (m *Manager) StartObserver(p profile.Profile, authToken, topic string, opts ObserverOpts) (string, error) {
	receiverQueueSize := opts.ReceiverQueueSize
	if receiverQueueSize == 0 {
		receiverQueueSize = DefaultReceiverQueueSize
	}
	if err := ValidateReceiverQueueSize(receiverQueueSize); err != nil {
		return "", err
	}
	matcher, startTime, err := observerFilterAndStartTime(opts)
	if err != nil {
		return "", fmt.Errorf("invalid observer filter: %w", err)
	}
	sessionID := uuid.NewString()
	cfg := p.EffectivePulsarConfig()
	obs, err := newObserver(m.ctx, sessionID, cfg.ServiceURL, authToken, topic, opts.StartPosition, startTime, receiverQueueSize, opts.StartPaused, matcher,
		buildDecode(opts.Codec, opts.SchemaPath, opts.DecodeOptions, opts.DecodeMiss),
		func(msg PulsarMessage) { m.emit("stream:"+sessionID, msg) },
	)
	if err != nil {
		return "", fmt.Errorf("start observer: %w", err)
	}

	m.mu.Lock()
	m.sessions[sessionID] = obs
	m.profileSessions[p.ID] = append(m.profileSessions[p.ID], sessionID)
	m.mu.Unlock()

	return sessionID, nil
}

// observerFilterAndStartTime intersects the original start time with the filter.
// Seeking alone is insufficient: a broker may return earlier messages in a batch.
func observerFilterAndStartTime(opts ObserverOpts) (*messagefilter.Matcher, *time.Time, error) {
	filter := opts.Filter
	startTime := opts.StartTime
	if startTime != nil && (filter.TimestampFrom == nil || startTime.UnixMilli() > *filter.TimestampFrom) {
		from := startTime.UnixMilli()
		filter.TimestampFrom = &from
	}
	matcher, err := messagefilter.New(filter)
	if err != nil {
		return nil, nil, err
	}
	// Empty/default and latest starts must never replay historical messages.
	if startTime != nil || (opts.StartPosition != "" && opts.StartPosition != "latest") {
		startTime = matcher.LowerBound()
	}
	return matcher, startTime, nil
}

// ActivateObserver releases a paused observer after its event listener is ready.
// Legacy observers start immediately, so activation is harmless for those readers.
func (m *Manager) ActivateObserver(sessionID string) error {
	m.mu.RLock()
	session, ok := m.sessions[sessionID]
	m.mu.RUnlock()
	if !ok {
		return apperr.NotFound("session", sessionID)
	}
	observer, ok := session.(*ObserverSession)
	if !ok {
		return apperr.Validation("session", "not an observer session")
	}
	observer.Activate()
	return nil
}

// StartConsumer starts a new Pulsar subscription session and returns the session ID.
func (m *Manager) StartConsumer(p profile.Profile, authToken, topic string, opts ConsumerOpts) (string, error) {
	receiverQueueSize := opts.ReceiverQueueSize
	if receiverQueueSize == 0 {
		receiverQueueSize = DefaultReceiverQueueSize
	}
	if err := ValidateReceiverQueueSize(receiverQueueSize); err != nil {
		return "", err
	}
	sessionID := uuid.NewString()
	cfg := p.EffectivePulsarConfig()
	cons, err := newConsumer(m.ctx, sessionID, cfg.ServiceURL, authToken, topic, opts.SubscriptionName, opts.StartPosition, opts.StartTime, receiverQueueSize,
		buildDecode(opts.Codec, opts.SchemaPath, opts.DecodeOptions, opts.DecodeMiss),
		func(msg PulsarMessage) { m.emit("stream:"+sessionID, msg) },
	)
	if err != nil {
		return "", fmt.Errorf("start consumer: %w", err)
	}

	m.mu.Lock()
	m.sessions[sessionID] = cons
	m.profileSessions[p.ID] = append(m.profileSessions[p.ID], sessionID)
	m.mu.Unlock()

	return sessionID, nil
}

func buildDecode(codec *schema.Codec, schemaPath string, decodeOptions *schema.DecodeOptions, onMiss func(reason string)) func([]byte) decodedPayload {
	if codec == nil || schemaPath == "" {
		return func(raw []byte) decodedPayload {
			return decodedPayload{display: safeString(raw)}
		}
	}
	options := schema.DefaultDecodeOptions()
	if decodeOptions != nil {
		options = *decodeOptions
	}
	warned := false
	return func(raw []byte) decodedPayload {
		if display, detail, notice, ok, err := codec.DecodeValueWithOptions(schemaPath, raw, options); err != nil {
			if !warned {
				if schema.IsDecodeMiss(err) {
					if onMiss != nil {
						onMiss(err.Error())
					}
				} else {
					slog.Warn("avro decode disabled for schema", "path", schemaPath, "err", err)
				}
				warned = true
			}
			return decodedPayload{
				display:     safeString(raw),
				decodeError: err.Error(),
			}
		} else if ok {
			return decodedPayload{
				display:      display,
				detail:       detail,
				decodeNotice: notice,
				decodeError:  "",
			}
		}
		return decodedPayload{display: safeString(raw)}
	}
}

// CommitSession acknowledges all pending messages for a subscription session.
// Returns an error if the session is not found or is not a consumer session.
func (m *Manager) CommitSession(ctx context.Context, sessionID string) error {
	m.mu.RLock()
	s, ok := m.sessions[sessionID]
	m.mu.RUnlock()
	if !ok {
		return apperr.NotFound("session", sessionID)
	}
	cs, ok := s.(*ConsumerSession)
	if !ok {
		return apperr.Validation("session", "not a consumer session")
	}
	return cs.Commit(ctx)
}

// Stop cancels a session and removes it from the registry.
func (m *Manager) Stop(sessionID string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	if s, ok := m.sessions[sessionID]; ok {
		s.Stop()
		delete(m.sessions, sessionID)
	}
	for profileID, sessionIDs := range m.profileSessions {
		remaining := removeSessionID(sessionIDs, sessionID)
		if len(remaining) == 0 {
			delete(m.profileSessions, profileID)
		} else {
			m.profileSessions[profileID] = remaining
		}
	}
}

func removeSessionID(sessionIDs []string, sessionID string) []string {
	remaining := make([]string, 0, len(sessionIDs))
	for _, id := range sessionIDs {
		if id != sessionID {
			remaining = append(remaining, id)
		}
	}
	return remaining
}

// StopProfile stops all sessions for the given profile ID.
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

// StopAll cancels all active sessions (called on profile switch).
func (m *Manager) StopAll() {
	m.mu.Lock()
	defer m.mu.Unlock()
	for id, s := range m.sessions {
		s.Stop()
		delete(m.sessions, id)
	}
	m.profileSessions = make(map[string][]string)
}
