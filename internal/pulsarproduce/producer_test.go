package pulsarproduce

import (
	"reflect"
	"testing"

	"github.com/yanbo92/topicconsole/internal/broker"
)

func TestPropertiesFromHeaders(t *testing.T) {
	got := propertiesFromHeaders([]broker.ProduceHeader{
		{Key: "trace", Value: "abc"},
		{Key: "", Value: "ignored"},
		{Key: "source", Value: "codex"},
	})

	want := map[string]string{"trace": "abc", "source": "codex"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("properties = %#v, want %#v", got, want)
	}
}
