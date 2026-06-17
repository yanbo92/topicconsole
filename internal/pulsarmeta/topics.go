package pulsarmeta

import (
	"context"
	"fmt"
	"sort"

	"pulsardesk/internal/broker"
	"pulsardesk/internal/pulsaradmin"
	"pulsardesk/internal/pulsartopic"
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
		topics = append(topics, broker.Topic{
			FullName:   fullName,
			Name:       name,
			Tenant:     tenant,
			Namespace:  namespace,
			Partitions: 1,
		})
	}

	sort.Slice(topics, func(i, j int) bool {
		return topics[i].Name < topics[j].Name
	})
	return topics, nil
}
