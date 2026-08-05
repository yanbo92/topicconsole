package pulsarproduce

import (
	"context"
	"fmt"

	"github.com/apache/pulsar-client-go/pulsar"
	"github.com/yanbo92/topicconsole/internal/broker"
	"github.com/yanbo92/topicconsole/internal/pulsarconn"
)

func ProduceMessage(ctx context.Context, serviceURL, authToken string, req broker.ProduceRequest) error {
	return ProduceMessageBytes(ctx, serviceURL, authToken, req, []byte(req.Value))
}

// ProduceMessageBytes sends a single message using the supplied payload bytes.
// Callers that encode a value (for example, with a local Avro schema) can use
// this helper while retaining the same topic, key, and header behavior.
func ProduceMessageBytes(ctx context.Context, serviceURL, authToken string, req broker.ProduceRequest, payload []byte) error {
	client, err := pulsarconn.NewClient(pulsarconn.Config{ServiceURL: serviceURL, AuthToken: authToken})
	if err != nil {
		return fmt.Errorf("create Pulsar client: %w", err)
	}
	defer client.Close()

	producer, err := client.CreateProducer(pulsar.ProducerOptions{
		Topic:           req.Topic,
		DisableBatching: true,
	})
	if err != nil {
		return fmt.Errorf("create Pulsar producer: %w", err)
	}
	defer producer.Close()

	msg := &pulsar.ProducerMessage{
		Key:        req.Key,
		Payload:    payload,
		Properties: propertiesFromHeaders(req.Headers),
	}
	if _, err := producer.Send(ctx, msg); err != nil {
		return fmt.Errorf("produce Pulsar message: %w", err)
	}
	return nil
}

func propertiesFromHeaders(headers []broker.ProduceHeader) map[string]string {
	if len(headers) == 0 {
		return nil
	}
	properties := make(map[string]string, len(headers))
	for _, header := range headers {
		if header.Key == "" {
			continue
		}
		properties[header.Key] = header.Value
	}
	if len(properties) == 0 {
		return nil
	}
	return properties
}
