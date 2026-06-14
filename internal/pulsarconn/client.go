package pulsarconn

import (
	"strings"
	"time"

	"github.com/apache/pulsar-client-go/pulsar"
)

const DefaultServiceURL = "pulsar://localhost:6650"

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
