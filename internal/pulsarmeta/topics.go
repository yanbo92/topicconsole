package pulsarmeta

import (
	"context"
	"fmt"
	"sort"

	"pulsardesk/internal/broker"
	"pulsardesk/internal/pulsaradmin"
	"pulsardesk/internal/pulsartopic"
)

type listedTopic struct {
	broker.Topic
	partitioned bool
}

func ListTopics(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace string) ([]broker.Topic, error) {
	listed, err := listNamespaceTopics(ctx, admin, tenant, namespace)
	if err != nil {
		return nil, err
	}

	topics := make([]broker.Topic, 0, len(listed))
	for _, topic := range listed {
		topics = append(topics, topic.Topic)
	}
	return topics, nil
}

func listNamespaceTopics(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace string) ([]listedTopic, error) {
	fullNames, err := admin.ListTopics(ctx, tenant, namespace)
	if err != nil {
		return nil, fmt.Errorf("list Pulsar topics: %w", err)
	}

	topicsByName := make(map[string]listedTopic, len(fullNames))
	for _, fullName := range fullNames {
		name := pulsartopic.ShortName(fullName)
		if name == "" {
			continue
		}
		topicsByName[fullName] = listedTopic{
			Topic: broker.Topic{
				FullName:   fullName,
				Name:       name,
				Tenant:     tenant,
				Namespace:  namespace,
				Partitions: 1,
			},
		}
	}

	partitionedNames, err := admin.ListPartitionedTopics(ctx, tenant, namespace)
	if err != nil {
		if !pulsaradmin.IsHTTPStatus(err, 404) {
			return nil, fmt.Errorf("list Pulsar partitioned topics: %w", err)
		}
		partitionedNames = nil
	}
	for _, fullName := range partitionedNames {
		name := pulsartopic.ShortName(fullName)
		if name == "" {
			continue
		}
		metadata, err := admin.GetPartitionedTopicMetadata(ctx, tenant, namespace, name)
		if err != nil {
			if pulsaradmin.IsHTTPStatus(err, 404) {
				continue
			}
			return nil, fmt.Errorf("get Pulsar partitioned metadata for %s: %w", name, err)
		}
		if metadata.Deleted || metadata.Partitions <= 0 {
			continue
		}
		topicsByName[fullName] = listedTopic{
			Topic: broker.Topic{
				FullName:   fullName,
				Name:       name,
				Tenant:     tenant,
				Namespace:  namespace,
				Partitions: metadata.Partitions,
			},
			partitioned: true,
		}
		for i := 0; i < metadata.Partitions; i++ {
			delete(topicsByName, fmt.Sprintf("%s-partition-%d", fullName, i))
		}
	}

	topics := make([]listedTopic, 0, len(topicsByName))
	for _, topic := range topicsByName {
		topics = append(topics, topic)
	}
	sort.Slice(topics, func(i, j int) bool {
		return topics[i].Name < topics[j].Name
	})
	return topics, nil
}

func getListedTopicStats(ctx context.Context, admin *pulsaradmin.Client, topic listedTopic) (pulsaradmin.TopicStats, error) {
	if topic.partitioned {
		return admin.GetPartitionedTopicStats(ctx, topic.Tenant, topic.Namespace, topic.Name)
	}
	return admin.GetTopicStats(ctx, topic.Tenant, topic.Namespace, topic.Name)
}
