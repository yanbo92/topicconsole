package search

import (
	"time"

	"github.com/yanbo92/topicconsole/internal/schema"
)

// SearchRequest describes what and how to search in a Pulsar topic.
type SearchRequest struct {
	Topic         string                `json:"topic"`
	KeyPattern    string                `json:"keyPattern"`
	ValuePattern  string                `json:"valuePattern"`
	Partitions    []int32               `json:"partitions"`    // reserved for partitioned-topic search
	TimestampFrom *int64                `json:"timestampFrom"` // unix ms; filters Pulsar message publish time
	TimestampTo   *int64                `json:"timestampTo"`   // unix ms; filters Pulsar message publish time
	MaxResults    int                   `json:"maxResults"`    // default 1000
	MaxScan       int64                 `json:"maxScan"`       // default 1_000_000
	ValueMode     string                `json:"valueMode"`     // contains, jsonpath, or jmespath
	DecodeOptions *schema.DecodeOptions `json:"decodeOptions,omitempty"`
}

// SearchProgress is emitted periodically during a search scan.
type SearchProgress struct {
	Scanned  int64  `json:"scanned"`
	TotalEst int64  `json:"totalEst"`
	Matched  int    `json:"matched"`
	Done     bool   `json:"done"`
	Error    string `json:"error,omitempty"`
}

// SearchMatch is emitted for each message that matches the search pattern.
type SearchMatch struct {
	Topic            string    `json:"topic"`
	Partition        int32     `json:"partition"`
	LedgerID         int64     `json:"ledgerId"`
	EntryID          int64     `json:"entryId"`
	BatchIdx         int32     `json:"batchIdx"`
	Key              string    `json:"key"`
	Value            string    `json:"value"`
	DetailValue      string    `json:"detailValue,omitempty"`
	AvroDecodeError  string    `json:"avroDecodeError,omitempty"`
	AvroDecodeNotice string    `json:"avroDecodeNotice,omitempty"`
	Timestamp        time.Time `json:"timestamp"`
	Headers          []Header  `json:"headers"`
}

// Header is a single message property.
type Header struct {
	Key   string `json:"key"`
	Value string `json:"value"`
}
