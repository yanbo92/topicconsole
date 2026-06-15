package pulsarproduce

import (
	"context"
	"fmt"

	"github.com/apache/pulsar-client-go/pulsar"
	"pulsardesk/internal/broker"
	"pulsardesk/internal/pulsarconn"
)

func ProduceMessage(ctx context.Context, serviceURL, authToken string, req broker.ProduceRequest) error {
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
		Payload:    []byte(req.Value),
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
