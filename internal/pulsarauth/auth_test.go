package pulsarauth

import (
	"testing"

	"pulsardesk/internal/profile"
)

func TestStaticTokenAllowsNoAuth(t *testing.T) {
	token, err := StaticToken(profile.SASLConfig{}, "")
	if err != nil {
		t.Fatalf("StaticToken returned error: %v", err)
	}
	if token != "" {
		t.Fatalf("token = %q, want empty", token)
	}
}

func TestStaticTokenReturnsBearerToken(t *testing.T) {
	token, err := StaticToken(profile.SASLConfig{Mechanism: StaticTokenMechanism}, " secret ")
	if err != nil {
		t.Fatalf("StaticToken returned error: %v", err)
	}
	if token != "secret" {
		t.Fatalf("token = %q, want secret", token)
	}
}

func TestStaticTokenRejectsOAuth2Exchange(t *testing.T) {
	_, err := StaticToken(profile.SASLConfig{
		Mechanism:     StaticTokenMechanism,
		OAuthTokenURL: "https://auth.example.com/token",
	}, "secret")
	if err == nil {
		t.Fatalf("StaticToken returned nil error")
	}
}

func TestStaticTokenRejectsUnsupportedMechanism(t *testing.T) {
	_, err := StaticToken(profile.SASLConfig{Mechanism: "PLAIN"}, "secret")
	if err == nil {
		t.Fatalf("StaticToken returned nil error")
	}
}
