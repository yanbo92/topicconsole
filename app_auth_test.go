package main

import (
	"testing"

	"github.com/yanbo92/topicconsole/internal/profile"
	"github.com/yanbo92/topicconsole/internal/pulsarauth"
)

func TestCredentialAuthTokensUsesClientTokenForSameAdminAuth(t *testing.T) {
	clientToken, adminToken, err := credentialAuthTokens(profile.NamedCredential{
		Auth:          profile.AuthConfig{Mode: pulsarauth.StaticTokenMode},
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
		Auth:          profile.AuthConfig{Mode: pulsarauth.StaticTokenMode},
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
		Auth:          profile.AuthConfig{Mode: pulsarauth.StaticTokenMode},
		AdminAuthMode: profile.AdminAuthToken,
		AdminAuth:     profile.AuthConfig{Mode: pulsarauth.StaticTokenMode},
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
		Auth:          profile.AuthConfig{Mode: pulsarauth.StaticTokenMode},
		AdminAuthMode: "PLAIN",
	}, "client-secret", "admin-secret")
	if err == nil {
		t.Fatalf("credentialAuthTokens returned nil error")
	}
}
