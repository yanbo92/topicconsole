package pulsarconn

import (
	"context"
	"fmt"
	"strings"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
)

const DefaultServiceURL = "pulsar://localhost:6650"

const DefaultProbeTopic = "persistent://public/default/kafkalet-connection-probe"

type Config struct {
	ServiceURL        string
	OperationTimeout  time.Duration
	ConnectionTimeout time.Duration
}

func NewClient(cfg Config) (pulsar.Client, error) {
	cfg = cfg.withDefaults()

	return pulsar.NewClient(pulsar.ClientOptions{
		URL:               cfg.ServiceURL,
		OperationTimeout:  cfg.OperationTimeout,
		ConnectionTimeout: cfg.ConnectionTimeout,
	})
}

func TestConnection(ctx context.Context, cfg Config) error {
	client, err := NewClient(cfg)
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
		if err != nil {
			return fmt.Errorf("lookup Pulsar topic partitions: %w", err)
		}
		return nil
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
