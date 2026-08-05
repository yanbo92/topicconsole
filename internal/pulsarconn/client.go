package pulsarconn

import (
	"context"
	"fmt"
	"strings"
	"sync"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
	pulsarlog "github.com/apache/pulsar-client-go/pulsar/log"
)

const DefaultServiceURL = "pulsar://localhost:6650"

const DefaultProbeTopic = "persistent://public/default/topicconsole-connection-probe"

type Config struct {
	ServiceURL        string
	AuthToken         string
	OperationTimeout  time.Duration
	ConnectionTimeout time.Duration
}

func NewClient(cfg Config) (pulsar.Client, error) {
	cfg = cfg.withDefaults()

	opts := pulsar.ClientOptions{
		URL:               cfg.ServiceURL,
		OperationTimeout:  cfg.OperationTimeout,
		ConnectionTimeout: cfg.ConnectionTimeout,
	}
	if cfg.AuthToken != "" {
		opts.Authentication = pulsar.NewAuthenticationToken(cfg.AuthToken)
	}
	return pulsar.NewClient(opts)
}

// TestConnection verifies that the Pulsar binary-protocol endpoint is
// reachable and that the broker accepts the connection handshake (including
// the token). It does NOT require any particular tenant or namespace to be
// accessible: a broker that responds at all — even with an authorization or
// not-found error for the probe topic — has been reached successfully. Only a
// transport-level failure (timeout, refused, failed handshake) is reported.
//
// On failure the returned error carries the underlying cause plus raw
// broker/client diagnostics, so opaque upstream messages such as
// "no partitioned metadata for topic" can be diagnosed.
func TestConnection(ctx context.Context, cfg Config) error {
	cfg = cfg.withDefaults()

	capt := newCaptureLogger()
	opts := pulsar.ClientOptions{
		URL:               cfg.ServiceURL,
		OperationTimeout:  cfg.OperationTimeout,
		ConnectionTimeout: cfg.ConnectionTimeout,
		Logger:            capt,
	}
	if cfg.AuthToken != "" {
		opts.Authentication = pulsar.NewAuthenticationToken(cfg.AuthToken)
	}
	client, err := pulsar.NewClient(opts)
	if err != nil {
		return fmt.Errorf("create Pulsar client: %w", err)
	}
	defer client.Close()

	errCh := make(chan error, 1)
	go func() {
		_, err := client.TopicPartitions(DefaultProbeTopic)
		errCh <- err
	}()

	select {
	case <-ctx.Done():
		return ctx.Err()
	case err := <-errCh:
		if err == nil {
			return nil
		}
		// The client logs the broker's partitioned-metadata response before
		// any topic-level error is raised, so a captured response means the
		// TCP connection, the Pulsar handshake, and the token were all
		// accepted — the endpoint is reachable. Topic-level errors
		// (authorization, not-found, unexpected response shape) are not
		// connection failures, so they don't fail the probe.
		if capt.sawBrokerResponse() {
			return nil
		}
		return fmt.Errorf("connect to Pulsar broker: %w\n\nbroker diagnostics:\n%s", err, capt.diagnostics())
	}
}

func (cfg Config) withDefaults() Config {
	cfg.ServiceURL = strings.TrimSpace(cfg.ServiceURL)
	if cfg.ServiceURL == "" {
		cfg.ServiceURL = DefaultServiceURL
	}

	if cfg.OperationTimeout == 0 {
		cfg.OperationTimeout = 10 * time.Second
	}

	if cfg.ConnectionTimeout == 0 {
		cfg.ConnectionTimeout = 10 * time.Second
	}

	return cfg
}

// captureLogger is a pulsar log.Logger that records every log line so that
// TestConnection can tell whether the broker actually responded (the default
// logger drops Debug output, hiding the response line) and can surface the
// raw response to explain opaque upstream errors.
//
// It implements both log.Logger and log.Entry: the With*/WithError builders
// return the logger itself so no context is lost.
type captureLogger struct {
	mu    sync.Mutex
	lines []string
}

func newCaptureLogger() *captureLogger { return &captureLogger{} }

func (l *captureLogger) record(level, msg string) {
	l.mu.Lock()
	l.lines = append(l.lines, level+" "+msg)
	l.mu.Unlock()
}

func (l *captureLogger) SubLogger(_ pulsarlog.Fields) pulsarlog.Logger     { return l }
func (l *captureLogger) WithFields(_ pulsarlog.Fields) pulsarlog.Entry     { return l }
func (l *captureLogger) WithField(_ string, _ interface{}) pulsarlog.Entry { return l }
func (l *captureLogger) WithError(_ error) pulsarlog.Entry                 { return l }

func (l *captureLogger) Debug(args ...interface{})         { l.record("DEBUG", fmt.Sprint(args...)) }
func (l *captureLogger) Info(args ...interface{})          { l.record("INFO", fmt.Sprint(args...)) }
func (l *captureLogger) Warn(args ...interface{})          { l.record("WARN", fmt.Sprint(args...)) }
func (l *captureLogger) Error(args ...interface{})         { l.record("ERROR", fmt.Sprint(args...)) }
func (l *captureLogger) Debugf(f string, a ...interface{}) { l.record("DEBUG", fmt.Sprintf(f, a...)) }
func (l *captureLogger) Infof(f string, a ...interface{})  { l.record("INFO", fmt.Sprintf(f, a...)) }
func (l *captureLogger) Warnf(f string, a ...interface{})  { l.record("WARN", fmt.Sprintf(f, a...)) }
func (l *captureLogger) Errorf(f string, a ...interface{}) { l.record("ERROR", fmt.Sprintf(f, a...)) }

// sawBrokerResponse reports whether the client logged a partitioned-metadata
// response from the broker, which proves the handshake completed and the
// broker accepted the request — i.e. the endpoint is reachable.
func (l *captureLogger) sawBrokerResponse() bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	for _, ln := range l.lines {
		if strings.Contains(ln, "partitioned metadata response") {
			return true
		}
	}
	return false
}

// diagnostics returns the log lines most useful for explaining a failure,
// preferring metadata/lookup lines and falling back to the full capture.
func (l *captureLogger) diagnostics() string {
	l.mu.Lock()
	defer l.mu.Unlock()

	var relevant []string
	for _, ln := range l.lines {
		lower := strings.ToLower(ln)
		if strings.Contains(lower, "metadata") || strings.Contains(lower, "lookup") || strings.Contains(lower, "topic") {
			relevant = append(relevant, ln)
		}
	}
	out := relevant
	if len(out) == 0 {
		out = l.lines
	}
	if len(out) > 50 {
		out = out[len(out)-50:]
	}
	return strings.Join(out, "\n")
}
