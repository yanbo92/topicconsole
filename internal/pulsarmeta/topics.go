package pulsarmeta

import (
	"context"
	"fmt"
	"sort"

	"kafkalet/internal/broker"
	"kafkalet/internal/pulsaradmin"
	"kafkalet/internal/pulsartopic"
)

func ListTopics(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace string) ([]broker.Topic, error) {
	fullNames, err := admin.ListTopics(ctx, tenant, namespace)
	if err != nil {
		return nil, fmt.Errorf("list Pulsar topics: %w", err)
	}

	topics := make([]broker.Topic, 0, len(fullNames))
	for _, fullName := range fullNames {
		name := pulsartopic.ShortName(fullName)
		if name == "" {
			continue
		}
		topics = append(topics, broker.Topic{Name: name, Partitions: 1})
	}

	sort.Slice(topics, func(i, j int) bool {
		return topics[i].Name < topics[j].Name
	})
	return topics, nil
}
