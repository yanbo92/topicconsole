package profile

import "strings"

const (
	DefaultPulsarServiceURL = "pulsar://localhost:6650"
	DefaultPulsarAdminURL   = "http://localhost:8080"

	AuthModeNone  = "NONE"
	AuthModeToken = "TOKEN"

	AdminAuthSame  = "SAME"
	AdminAuthNone  = "NONE"
	AdminAuthToken = "TOKEN"
)

// Profile is a saved Pulsar connection configuration.
type Profile struct {
	ID                 string              `json:"id"`
	Name               string              `json:"name"`
	Pulsar             PulsarConfig        `json:"pulsar"`
	Auth               AuthConfig          `json:"auth"`
	Token              string              `json:"token,omitempty"`
	TLS                TLSConfig           `json:"tls"`
	Credentials        []NamedCredential   `json:"credentials,omitempty"`
	ActiveCredentialID string              `json:"activeCredentialID,omitempty"`
	TopicGroups        []TopicGroup        `json:"topicGroups,omitempty"`
	PinnedTopics       []string            `json:"pinnedTopics,omitempty"`
	PinnedTenants      []string            `json:"pinnedTenants,omitempty"`
	CustomTenants      []string            `json:"customTenants,omitempty"`
	CustomNamespaces   []string            `json:"customNamespaces,omitempty"`
	AvroSchemas        []AvroSchemaMapping `json:"avroSchemas,omitempty"`
	Discovery          *DiscoveryMetadata  `json:"discovery,omitempty"`
}

// NamedCredential is a named set of Pulsar auth settings for a profile.
// Multiple credentials allow different users/ACLs on the same cluster.
type NamedCredential struct {
	ID            string     `json:"id"`
	Name          string     `json:"name"`
	Auth          AuthConfig `json:"auth"`
	Token         string     `json:"token,omitempty"`
	AdminAuthMode string     `json:"adminAuthMode,omitempty"` // empty/SAME | NONE | TOKEN
	AdminAuth     AuthConfig `json:"adminAuth,omitempty"`
	AdminToken    string     `json:"adminToken,omitempty"`
}

// TopicGroup is a user-defined grouping of topics within a profile.
type TopicGroup struct {
	ID     string   `json:"id"`
	Name   string   `json:"name"`
	Topics []string `json:"topics"`
}

// AvroSchemaMapping maps a topic or namespace wildcard to a local .avsc file.
type AvroSchemaMapping struct {
	TopicPattern string `json:"topicPattern"`
	SchemaPath   string `json:"schemaPath"`
}

// DiscoveryMetadata records how an imported profile can be refreshed.
type DiscoveryMetadata struct {
	ConnectorID string            `json:"connectorId"`
	Inputs      map[string]string `json:"inputs,omitempty"`
	SSH         *DiscoverySSHAuth `json:"ssh,omitempty"`
	LastRunAt   string            `json:"lastRunAt,omitempty"`
}

// DiscoverySSHAuth records the SSH auth used for discovery refreshes. Like
// Pulsar tokens, this is stored plainly in the user's TopicConsole config file.
type DiscoverySSHAuth struct {
	Mode           string `json:"mode,omitempty"`
	Password       string `json:"password,omitempty"`
	PrivateKeyPath string `json:"privateKeyPath,omitempty"`
	Passphrase     string `json:"passphrase,omitempty"`
}

// PulsarConfig contains the Pulsar-specific connection details for a profile entry.
type PulsarConfig struct {
	ServiceURL string `json:"serviceURL,omitempty"`
	AdminURL   string `json:"adminURL,omitempty"`
}

func (p Profile) EffectivePulsarConfig() PulsarConfig {
	cfg := PulsarConfig{
		ServiceURL: strings.TrimSpace(p.Pulsar.ServiceURL),
		AdminURL:   strings.TrimRight(strings.TrimSpace(p.Pulsar.AdminURL), "/"),
	}
	if cfg.ServiceURL == "" {
		cfg.ServiceURL = DefaultPulsarServiceURL
	}
	if cfg.AdminURL == "" {
		cfg.AdminURL = DefaultPulsarAdminURL
	}
	return cfg
}

// ResolveAvroSchemaPath returns the schema path for a topic.
// Exact topic matches win over tenant-wildcard exact-topic matches, which win
// over trailing-wildcard namespace matches.
func (p Profile) ResolveAvroSchemaPath(topic string) string {
	topic = strings.TrimSpace(topic)
	if topic == "" {
		return ""
	}

	logicalTopic := normalizePartitionedTopicName(topic)
	bestLogicalExactSchemaPath := ""
	bestTenantWildcardSpecificity := -1
	bestTenantWildcardSchemaPath := ""
	bestWildcardPrefix := ""
	bestSchemaPath := ""
	for _, mapping := range p.AvroSchemas {
		pattern := strings.TrimSpace(mapping.TopicPattern)
		schemaPath := strings.TrimSpace(mapping.SchemaPath)
		if pattern == "" || schemaPath == "" {
			continue
		}
		if pattern == topic {
			return schemaPath
		}
		if logicalTopic != topic && pattern == logicalTopic && bestLogicalExactSchemaPath == "" {
			bestLogicalExactSchemaPath = schemaPath
			continue
		}
		if specificity, ok := matchTenantWildcardTopicPattern(pattern, topic); ok && specificity > bestTenantWildcardSpecificity {
			bestTenantWildcardSpecificity = specificity
			bestTenantWildcardSchemaPath = schemaPath
			continue
		}
		if logicalTopic != topic {
			if specificity, ok := matchTenantWildcardTopicPattern(pattern, logicalTopic); ok && specificity > bestTenantWildcardSpecificity {
				bestTenantWildcardSpecificity = specificity
				bestTenantWildcardSchemaPath = schemaPath
				continue
			}
		}
		if !strings.HasSuffix(pattern, "*") {
			continue
		}
		prefix := strings.TrimSuffix(pattern, "*")
		if strings.HasPrefix(topic, prefix) && len(prefix) > len(bestWildcardPrefix) {
			bestWildcardPrefix = prefix
			bestSchemaPath = schemaPath
		}
	}
	if bestLogicalExactSchemaPath != "" {
		return bestLogicalExactSchemaPath
	}
	if bestTenantWildcardSchemaPath != "" {
		return bestTenantWildcardSchemaPath
	}
	return bestSchemaPath
}

func normalizePartitionedTopicName(topic string) string {
	const partitionSuffix = "-partition-"

	scheme, rest, ok := strings.Cut(topic, "://")
	if !ok {
		return topic
	}

	parts := strings.Split(rest, "/")
	if len(parts) != 3 {
		return topic
	}

	name := parts[2]
	idx := strings.LastIndex(name, partitionSuffix)
	if idx < 0 {
		return topic
	}
	suffix := name[idx+len(partitionSuffix):]
	if suffix == "" {
		return topic
	}
	for _, ch := range suffix {
		if ch < '0' || ch > '9' {
			return topic
		}
	}

	parts[2] = name[:idx]
	return scheme + "://" + strings.Join(parts, "/")
}

func matchTenantWildcardTopicPattern(pattern, topic string) (int, bool) {
	const wildcard = "://*/"

	patternScheme, patternRest, ok := strings.Cut(pattern, wildcard)
	if !ok {
		return 0, false
	}

	topicScheme, topicRest, ok := strings.Cut(topic, "://")
	if !ok || topicScheme != patternScheme {
		return 0, false
	}

	patternParts := strings.Split(patternRest, "/")
	topicParts := strings.Split(topicRest, "/")
	if len(patternParts) != 2 || len(topicParts) != 3 {
		return 0, false
	}

	if patternParts[0] != topicParts[1] || patternParts[1] != topicParts[2] {
		return 0, false
	}

	return len(patternRest), true
}

// AuthConfig holds the Pulsar auth mode for a connection or named credential.
type AuthConfig struct {
	Mode string `json:"mode"` // empty/NONE | TOKEN
}

// TLSConfig holds TLS settings. Cert paths point to PEM files on disk.
type TLSConfig struct {
	Enabled            bool   `json:"enabled"`
	InsecureSkipVerify bool   `json:"insecureSkipVerify"` // dev only
	CACertPath         string `json:"caCertPath"`
	ClientCertPath     string `json:"clientCertPath"`
	ClientKeyPath      string `json:"clientKeyPath"`
}
