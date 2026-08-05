package main

import (
	"context"
	"os"
	"testing"
	"time"

	"github.com/yanbo92/topicconsole/internal/pulsaradmin"
)

// TestCustomTenantEndToEnd exercises the full custom-tenant fallback against
// a real token-auth Pulsar:
//  1. a super-user token lists live tenants, and custom tenants are merged in;
//  2. a token the broker rejects (stands in for a non-super-user token that
//     can't ListTenants) degrades to the custom tenants alone;
//  3. with no custom tenants, the rejected call surfaces the real error so the
//     UI can prompt the user to add one;
//  4. once a tenant is in the tree, its namespaces are browseable.
//
// Run with:
//
//	./scripts/pulsar-token-local.sh up && ./scripts/pulsar-token-local.sh bootstrap
//	TOPICCONSOLE_PULSAR_INTEGRATION=1 \
//	TOPICCONSOLE_PULSAR_ADMIN_URL=http://localhost:18082 \
//	TOPICCONSOLE_PULSAR_TOKEN="$(./scripts/pulsar-token-local.sh token)" \
//	go test . -run TestCustomTenantEndToEnd -count=1
func TestCustomTenantEndToEnd(t *testing.T) {
	if os.Getenv("TOPICCONSOLE_PULSAR_INTEGRATION") != "1" {
		t.Skip("set TOPICCONSOLE_PULSAR_INTEGRATION=1 to run the custom-tenant e2e test")
	}
	adminURL := os.Getenv("TOPICCONSOLE_PULSAR_ADMIN_URL")
	if adminURL == "" {
		adminURL = "http://localhost:18082"
	}
	superUserToken := os.Getenv("TOPICCONSOLE_PULSAR_TOKEN")
	if superUserToken == "" {
		t.Skip("set TOPICCONSOLE_PULSAR_TOKEN to a super-user token")
	}

	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	custom := []string{"alpha-app"}

	// 1. Super-user token lists live tenants; custom tenants are merged in.
	live, err := pulsaradmin.NewClientWithToken(adminURL, superUserToken).ListTenants(ctx)
	merged, mErr := mergeTenantList(live, err, custom, nil)
	if mErr != nil {
		t.Fatalf("merge with super-user token: unexpected error %v", mErr)
	}
	if !containsStr(merged, "alpha-app") {
		t.Fatalf("merged tenants %v missing custom alpha-app", merged)
	}

	// 2. A token the broker rejects (simulates a non-super-user token that
	//    can't ListTenants) degrades to the custom tenants alone.
	bad, badErr := pulsaradmin.NewClientWithToken(adminURL, "not-a-real-token").ListTenants(ctx)
	if badErr == nil {
		t.Fatalf("expected ListTenants with rejected token to fail, got %v", bad)
	}
	degraded, dErr := mergeTenantList(bad, badErr, custom, nil)
	if dErr != nil {
		t.Fatalf("expected degrade to custom tenants, got error %v", dErr)
	}
	if len(degraded) != 1 || degraded[0] != "alpha-app" {
		t.Fatalf("degraded = %v, want [alpha-app]", degraded)
	}

	// 3. With no custom tenants, a rejected call surfaces the real error so
	//    the UI can tell the user to add one.
	if _, noFallback := mergeTenantList(bad, badErr, nil, nil); noFallback == nil {
		t.Fatalf("expected error when no custom tenants to fall back on")
	}

	// 4. Once a tenant is in the tree, its namespaces are browseable. Use a
	//    live tenant (guaranteed to exist and have a namespace) rather than a
	//    hard-coded name.
	if len(live) == 0 {
		t.Fatalf("expected at least one live tenant to browse")
	}
	browseTenant := live[0]
	if _, err := pulsaradmin.NewClientWithToken(adminURL, superUserToken).ListNamespaces(ctx, browseTenant); err != nil {
		t.Fatalf("ListNamespaces(%s) after selecting tenant: %v", browseTenant, err)
	}
}

func containsStr(slice []string, v string) bool {
	for _, s := range slice {
		if s == v {
			return true
		}
	}
	return false
}
