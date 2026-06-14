package broker

// Topic is a Pulsar topic with basic metadata returned to the frontend.
type Topic struct {
	Name       string `json:"name"`
	Partitions int    `json:"partitions"`
}

// CreateTopicRequest holds parameters for creating a Pulsar topic.
type CreateTopicRequest struct {
	Name              string `json:"name"`
	Partitions        int    `json:"partitions"`
	ReplicationFactor int    `json:"replicationFactor"`
}

// ProduceHeader is a Pulsar message property.
type ProduceHeader struct {
	Key   string `json:"key"`
	Value string `json:"value"`
}

// ProduceRequest carries the fields needed to produce a single message.
type ProduceRequest struct {
	Topic     string          `json:"topic"`
	Partition int32           `json:"partition"` // reserved for partitioned-topic support
	Key       string          `json:"key"`
	Value     string          `json:"value"`
	Headers   []ProduceHeader `json:"headers"`
}
