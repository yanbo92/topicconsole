package pulsarauth

import (
	"testing"

	"github.com/yanbo92/topicconsole/internal/profile"
)

func TestStaticTokenAllowsNoAuth(t *testing.T) {
	token, err := StaticToken(profile.AuthConfig{}, "")
	if err != nil {
		t.Fatalf("StaticToken returned error: %v", err)
	}
	if token != "" {
		t.Fatalf("token = %q, want empty", token)
	}
}

func TestStaticTokenReturnsBearerToken(t *testing.T) {
	token, err := StaticToken(profile.AuthConfig{Mode: StaticTokenMode}, " secret ")
	if err != nil {
		t.Fatalf("StaticToken returned error: %v", err)
	}
	if token != "secret" {
		t.Fatalf("token = %q, want secret", token)
	}
}

func TestStaticTokenRejectsUnsupportedMode(t *testing.T) {
	_, err := StaticToken(profile.AuthConfig{Mode: "OAUTH2"}, "secret")
	if err == nil {
		t.Fatalf("StaticToken returned nil error")
	}
}
