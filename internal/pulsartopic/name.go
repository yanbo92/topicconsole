package pulsartopic

import (
	"strings"

	"pulsardesk/internal/profile"
)

func FullName(cfg profile.PulsarConfig, topic string) string {
	topic = strings.TrimSpace(topic)
	if topic == "" || strings.Contains(topic, "://") {
		return topic
	}
	if strings.HasPrefix(topic, "persistent://") || strings.HasPrefix(topic, "non-persistent://") {
		return topic
	}
	return "persistent://" + cfg.Tenant + "/" + cfg.Namespace + "/" + strings.TrimPrefix(topic, "/")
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
