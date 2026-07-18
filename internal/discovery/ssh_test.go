package discovery

import "testing"

func TestNormalizeCommandLineEndings(t *testing.T) {
	got := normalizeCommandLineEndings("first\r\nsecond\rthird\nfourth")
	if want := "first\nsecond\nthird\nfourth"; got != want {
		t.Fatalf("normalizeCommandLineEndings() = %q, want %q", got, want)
	}
}
