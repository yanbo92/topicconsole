package main

import (
	"testing"

	"pulsardesk/internal/profile"
	"pulsardesk/internal/pulsarauth"
)

func TestCredentialAuthTokensUsesClientTokenForSameAdminAuth(t *testing.T) {
	clientToken, adminToken, err := credentialAuthTokens(profile.NamedCredential{
		SASL:          profile.SASLConfig{Mechanism: pulsarauth.StaticTokenMechanism},
		AdminAuthMode: profile.AdminAuthSame,
	}, "client-secret", "admin-secret")
	if err != nil {
		t.Fatalf("credentialAuthTokens returned error: %v", err)
	}
	if clientToken != "client-secret" {
		t.Fatalf("clientToken = %q, want client-secret", clientToken)
	}
	if adminToken != "client-secret" {
		t.Fatalf("adminToken = %q, want client-secret", adminToken)
	}
}

func TestCredentialAuthTokensAllowsNoAdminAuth(t *testing.T) {
	clientToken, adminToken, err := credentialAuthTokens(profile.NamedCredential{
		SASL:          profile.SASLConfig{Mechanism: pulsarauth.StaticTokenMechanism},
		AdminAuthMode: profile.AdminAuthNone,
	}, "client-secret", "admin-secret")
	if err != nil {
		t.Fatalf("credentialAuthTokens returned error: %v", err)
	}
	if clientToken != "client-secret" {
		t.Fatalf("clientToken = %q, want client-secret", clientToken)
	}
	if adminToken != "" {
		t.Fatalf("adminToken = %q, want empty", adminToken)
	}
}

func TestCredentialAuthTokensUsesSeparateAdminToken(t *testing.T) {
	clientToken, adminToken, err := credentialAuthTokens(profile.NamedCredential{
		SASL:          profile.SASLConfig{Mechanism: pulsarauth.StaticTokenMechanism},
		AdminAuthMode: profile.AdminAuthToken,
		AdminSASL:     profile.SASLConfig{Mechanism: pulsarauth.StaticTokenMechanism},
	}, "client-secret", "admin-secret")
	if err != nil {
		t.Fatalf("credentialAuthTokens returned error: %v", err)
	}
	if clientToken != "client-secret" {
		t.Fatalf("clientToken = %q, want client-secret", clientToken)
	}
	if adminToken != "admin-secret" {
		t.Fatalf("adminToken = %q, want admin-secret", adminToken)
	}
}

func TestCredentialAuthTokensRejectsUnsupportedAdminMode(t *testing.T) {
	_, _, err := credentialAuthTokens(profile.NamedCredential{
		SASL:          profile.SASLConfig{Mechanism: pulsarauth.StaticTokenMechanism},
		AdminAuthMode: "PLAIN",
	}, "client-secret", "admin-secret")
	if err == nil {
		t.Fatalf("credentialAuthTokens returned nil error")
	}
}
