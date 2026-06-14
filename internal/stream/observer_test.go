package stream

import "testing"

type testMessageID struct {
	partition int32
}

func (id testMessageID) Serialize() []byte { return nil }
func (id testMessageID) LedgerID() int64   { return 0 }
func (id testMessageID) EntryID() int64    { return 0 }
func (id testMessageID) BatchIdx() int32   { return 0 }
func (id testMessageID) PartitionIdx() int32 {
	return id.partition
}
func (id testMessageID) BatchSize() int32 { return 0 }
func (id testMessageID) String() string   { return "" }

func TestPulsarPartitionMapsNonPartitionedTopicToZero(t *testing.T) {
	if got := pulsarPartition(testMessageID{partition: -1}); got != 0 {
		t.Fatalf("partition = %d, want 0", got)
	}
}

func TestConvertPropertiesSortsHeaders(t *testing.T) {
	headers := convertProperties(map[string]string{
		"zeta":  "last",
		"alpha": "first",
	})

	if len(headers) != 2 {
		t.Fatalf("headers = %#v", headers)
	}
	if headers[0].Key != "alpha" || headers[0].Value != "first" {
		t.Fatalf("headers[0] = %#v", headers[0])
	}
	if headers[1].Key != "zeta" || headers[1].Value != "last" {
		t.Fatalf("headers[1] = %#v", headers[1])
	}
}
