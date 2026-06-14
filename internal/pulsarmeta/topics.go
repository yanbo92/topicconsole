package pulsarmeta

import (
	"context"
	"fmt"
	"sort"
	"strings"

	"kafkalet/internal/broker"
	"kafkalet/internal/pulsaradmin"
)

func ListTopics(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace string) ([]broker.Topic, error) {
	fullNames, err := admin.ListTopics(ctx, tenant, namespace)
	if err != nil {
		return nil, fmt.Errorf("list Pulsar topics: %w", err)
	}

	topics := make([]broker.Topic, 0, len(fullNames))
	for _, fullName := range fullNames {
		name := shortTopicName(fullName)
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

func shortTopicName(fullName string) string {
	fullName = strings.TrimSpace(fullName)
	if fullName == "" {
		return ""
	}
	if i := strings.LastIndex(fullName, "/"); i >= 0 {
		return fullName[i+1:]
	}
	return fullName
}
