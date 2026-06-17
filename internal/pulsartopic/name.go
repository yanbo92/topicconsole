package pulsartopic

import (
	"fmt"
	"strings"
)

func FullName(tenant, namespace, topic string) string {
	topic = strings.TrimSpace(topic)
	if topic == "" || strings.Contains(topic, "://") {
		return topic
	}
	if strings.HasPrefix(topic, "persistent://") || strings.HasPrefix(topic, "non-persistent://") {
		return topic
	}
	return "persistent://" + tenant + "/" + namespace + "/" + strings.TrimPrefix(topic, "/")
}

func ShortName(topic string) string {
	topic = strings.TrimSpace(topic)
	if topic == "" {
		return ""
	}
	if i := strings.LastIndex(topic, "/"); i >= 0 {
		return topic[i+1:]
	}
	return topic
}

func ParseFullName(topic string) (tenant, namespace, name string, err error) {
	topic = strings.TrimSpace(topic)
	if topic == "" {
		return "", "", "", fmt.Errorf("topic is required")
	}
	if strings.HasPrefix(topic, "persistent://") {
		topic = strings.TrimPrefix(topic, "persistent://")
	} else if strings.HasPrefix(topic, "non-persistent://") {
		topic = strings.TrimPrefix(topic, "non-persistent://")
	} else {
		return "", "", "", fmt.Errorf("topic %q is not a full Pulsar topic name", topic)
	}
	parts := strings.SplitN(topic, "/", 3)
	if len(parts) != 3 || strings.TrimSpace(parts[0]) == "" || strings.TrimSpace(parts[1]) == "" || strings.TrimSpace(parts[2]) == "" {
		return "", "", "", fmt.Errorf("topic %q is not a valid Pulsar topic name", topic)
	}
	return parts[0], parts[1], parts[2], nil
}

func ParseNamespace(fullNamespace string) (tenant, namespace string, err error) {
	fullNamespace = strings.TrimSpace(fullNamespace)
	if fullNamespace == "" {
		return "", "", fmt.Errorf("namespace is required")
	}
	parts := strings.SplitN(fullNamespace, "/", 2)
	if len(parts) != 2 || strings.TrimSpace(parts[0]) == "" || strings.TrimSpace(parts[1]) == "" {
		return "", "", fmt.Errorf("namespace %q is not valid", fullNamespace)
	}
	return parts[0], parts[1], nil
}
