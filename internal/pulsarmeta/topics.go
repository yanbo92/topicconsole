package pulsarmeta

import (
	"context"
	"fmt"
	"sort"
	"strconv"
	"strings"
	"sync"

	"github.com/yanbo92/topicconsole/internal/broker"
	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
	"github.com/yanbo92/topicconsole/internal/pulsartopic"
)

type listedTopic struct {
	broker.Topic
	partitioned   bool
	needsMetadata bool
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
	topics, err := discoverNamespaceTopics(ctx, admin, tenant, namespace)
	if err != nil {
		return nil, err
	}

	resolved := make([]listedTopic, 0, len(topics))
	for _, topic := range topics {
		if !topic.needsMetadata {
			resolved = append(resolved, topic)
			continue
		}
		metadata, err := admin.GetPartitionedTopicMetadata(ctx, tenant, namespace, topic.Name)
		if err != nil {
			if pulsaradmin.IsHTTPStatus(err, 404) {
				continue
			}
			return nil, fmt.Errorf("get Pulsar partitioned metadata for %s: %w", topic.Name, err)
		}
		if metadata.Deleted || metadata.Partitions <= 0 {
			continue
		}
		topic.Partitions = metadata.Partitions
		resolved = append(resolved, topic)
	}
	return resolved, nil
}

// discoverNamespaceTopics returns the namespace topic names without waiting for
// per-topic partition metadata. Partition counts are best-effort until a scan
// enriches them with GetPartitionedTopicMetadata.
func discoverNamespaceTopics(ctx context.Context, admin *pulsaradmin.Client, tenant, namespace string) ([]listedTopic, error) {
	var (
		fullNames        []string
		partitionedNames []string
		listErr          error
		partitionedErr   error
		wait             sync.WaitGroup
	)
	wait.Add(2)
	go func() {
		defer wait.Done()
		requestCtx, cancel := context.WithTimeout(ctx, requestTimeout)
		defer cancel()
		fullNames, listErr = admin.ListTopics(requestCtx, tenant, namespace)
	}()
	go func() {
		defer wait.Done()
		requestCtx, cancel := context.WithTimeout(ctx, requestTimeout)
		defer cancel()
		partitionedNames, partitionedErr = admin.ListPartitionedTopics(requestCtx, tenant, namespace)
	}()
	wait.Wait()
	if listErr != nil {
		return nil, fmt.Errorf("list Pulsar topics: %w", listErr)
	}
	if partitionedErr != nil {
		if !pulsaradmin.IsHTTPStatus(partitionedErr, 404) {
			return nil, fmt.Errorf("list Pulsar partitioned topics: %w", partitionedErr)
		}
		partitionedNames = nil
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

	for _, fullName := range partitionedNames {
		name := pulsartopic.ShortName(fullName)
		if name == "" {
			continue
		}
		partitions := 0
		prefix := fullName + "-partition-"
		for candidate := range topicsByName {
			if !strings.HasPrefix(candidate, prefix) {
				continue
			}
			if _, _, ok := splitPhysicalPartitionName(pulsartopic.ShortName(candidate)); ok {
				partitions++
				delete(topicsByName, candidate)
			}
		}
		if partitions == 0 {
			partitions = 1
		}
		topicsByName[fullName] = listedTopic{
			Topic: broker.Topic{
				FullName:   fullName,
				Name:       name,
				Tenant:     tenant,
				Namespace:  namespace,
				Partitions: partitions,
			},
			partitioned:   true,
			needsMetadata: true,
		}
	}
	collapsePhysicalPartitions(topicsByName, tenant, namespace)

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

func collapsePhysicalPartitions(topicsByName map[string]listedTopic, tenant, namespace string) {
	type partitionGroup struct {
		baseFullName string
		baseName     string
		partitions   map[int]string
	}
	groups := map[string]*partitionGroup{}
	for fullName, topic := range topicsByName {
		baseName, partition, ok := splitPhysicalPartitionName(topic.Name)
		if !ok {
			continue
		}
		baseFullName := strings.TrimSuffix(fullName, fmt.Sprintf("-partition-%d", partition))
		group := groups[baseFullName]
		if group == nil {
			group = &partitionGroup{
				baseFullName: baseFullName,
				baseName:     baseName,
				partitions:   map[int]string{},
			}
			groups[baseFullName] = group
		}
		group.partitions[partition] = fullName
	}

	for _, group := range groups {
		if len(group.partitions) < 2 || topicsByName[group.baseFullName].partitioned {
			continue
		}
		contiguous := true
		for i := 0; i < len(group.partitions); i++ {
			if _, ok := group.partitions[i]; !ok {
				contiguous = false
				break
			}
		}
		if !contiguous {
			continue
		}
		for _, partitionFullName := range group.partitions {
			delete(topicsByName, partitionFullName)
		}
		topicsByName[group.baseFullName] = listedTopic{
			Topic: broker.Topic{
				FullName:   group.baseFullName,
				Name:       group.baseName,
				Tenant:     tenant,
				Namespace:  namespace,
				Partitions: len(group.partitions),
			},
			partitioned: true,
		}
	}
}

func splitPhysicalPartitionName(name string) (string, int, bool) {
	const marker = "-partition-"
	idx := strings.LastIndex(name, marker)
	if idx < 0 {
		return "", 0, false
	}
	base := name[:idx]
	if base == "" {
		return "", 0, false
	}
	partition, err := strconv.Atoi(name[idx+len(marker):])
	if err != nil || partition < 0 {
		return "", 0, false
	}
	return base, partition, true
}
