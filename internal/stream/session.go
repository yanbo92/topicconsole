package stream

import (
	"encoding/base64"
	"time"
	"unicode/utf8"
)

// Mode indicates how messages are read from Pulsar.
type Mode int

const (
	ModeObserver Mode = iota // read with a reader and no durable cursor
	ModeConsumer             // read with a subscription and acknowledge messages
)

// PulsarMessage is the payload shape sent to the frontend via Wails events.
type PulsarMessage struct {
	Topic            string    `json:"topic"`
	Partition        int32     `json:"partition"`
	LedgerID         int64     `json:"ledgerId"`
	EntryID          int64     `json:"entryId"`
	BatchIdx         int32     `json:"batchIdx"`
	Key              string    `json:"key"`   // UTF-8 text, or base64 if binary
	Value            string    `json:"value"` // UTF-8 text, or base64 if binary
	DetailValue      string    `json:"detailValue,omitempty"`
	AvroDecodeError  string    `json:"avroDecodeError,omitempty"`
	AvroDecodeNotice string    `json:"avroDecodeNotice,omitempty"`
	Timestamp        time.Time `json:"timestamp"`
	Headers          []Header  `json:"headers"`
}

// Header is a single message header.
type Header struct {
	Key   string `json:"key"`
	Value string `json:"value"`
}

// Session is the common interface for all stream session types.
type Session interface {
	ID() string
	Stop()
}

// safeString converts a byte slice to string. Uses base64 if the bytes
// are not valid UTF-8 (e.g. binary keys/values).
func safeString(b []byte) string {
	if len(b) == 0 {
		return ""
	}
	if utf8.Valid(b) {
		return string(b)
	}
	return base64.StdEncoding.EncodeToString(b)
}
