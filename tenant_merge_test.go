package main

import (
	"errors"
	"reflect"
	"testing"
)

func TestMergeTenantListAPISuccessMergesCustom(t *testing.T) {
	got, err := mergeTenantList([]string{"public", "sample"}, nil, []string{"alpha", "public"}, nil)
	if err != nil {
		t.Fatalf("mergeTenantList() unexpected error: %v", err)
	}
	want := []string{"alpha", "public", "sample"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("mergeTenantList() = %v, want %v", got, want)
	}
}

func TestMergeTenantListAPIErrorDegradesToCustom(t *testing.T) {
	apiErr := errors.New("GET /admin/v2/tenants: HTTP 403: requires super-user")
	got, err := mergeTenantList(nil, apiErr, []string{"alpha-app", "beta"}, nil)
	if err != nil {
		t.Fatalf("mergeTenantList() expected degrade to custom, got error: %v", err)
	}
	want := []string{"alpha-app", "beta"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("mergeTenantList() = %v, want %v", got, want)
	}
}

func TestMergeTenantListAPIErrorNoCustomReturnsError(t *testing.T) {
	apiErr := errors.New("GET /admin/v2/tenants: HTTP 403: requires super-user")
	got, err := mergeTenantList(nil, apiErr, nil, nil)
	if err == nil {
		t.Fatalf("mergeTenantList() expected error when no custom tenants to fall back on")
	}
	if got != nil {
		t.Fatalf("mergeTenantList() = %v, want nil", got)
	}
	if !errors.Is(err, apiErr) {
		t.Fatalf("mergeTenantList() error = %v, want %v", err, apiErr)
	}
}

func TestMergeTenantListHoistsPinnedToTop(t *testing.T) {
	pinned := map[string]bool{"sample": true}
	got, err := mergeTenantList([]string{"public", "sample", "alpha"}, nil, nil, pinned)
	if err != nil {
		t.Fatalf("mergeTenantList() unexpected error: %v", err)
	}
	want := []string{"sample", "alpha", "public"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("mergeTenantList() = %v, want pinned-first %v", got, want)
	}
}

func TestMergeTenantListPinnedAbsentNotInjected(t *testing.T) {
	pinned := map[string]bool{"ghost": true}
	got, err := mergeTenantList([]string{"public", "sample"}, nil, nil, pinned)
	if err != nil {
		t.Fatalf("mergeTenantList() unexpected error: %v", err)
	}
	want := []string{"public", "sample"}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("mergeTenantList() = %v, want %v (pinned must not inject unseen tenants)", got, want)
	}
}

func TestBuildTenantListResultPreservesFallbackAndWarning(t *testing.T) {
	apiErr := errors.New("GET /admin/v2/tenants: HTTP 403: requires super-user")
	got, err := buildTenantListResult(nil, apiErr, []string{"alpha"}, nil)
	if err != nil {
		t.Fatalf("buildTenantListResult() error = %v", err)
	}
	if !reflect.DeepEqual(got.Tenants, []string{"alpha"}) || got.Warning != apiErr.Error() {
		t.Fatalf("buildTenantListResult() = %+v, want alpha fallback and warning %q", got, apiErr)
	}
}

func TestBuildTenantListResultReturnsWarningWithoutFallback(t *testing.T) {
	apiErr := errors.New("GET /admin/v2/tenants: HTTP 403: requires super-user")
	got, err := buildTenantListResult(nil, apiErr, nil, nil)
	if err != nil {
		t.Fatalf("buildTenantListResult() error = %v", err)
	}
	if len(got.Tenants) != 0 || got.Warning != apiErr.Error() {
		t.Fatalf("buildTenantListResult() = %+v, want empty tenants and warning %q", got, apiErr)
	}
}

func TestMergeNamespaceListAPISuccessMergesCustomForTenant(t *testing.T) {
	got, err := mergeNamespaceList(
		"alpha",
		[]string{"alpha/live", "alpha/shared"},
		nil,
		[]string{"alpha/manual", "alpha/shared", "beta/other"},
	)
	if err != nil {
		t.Fatalf("mergeNamespaceList() unexpected error: %v", err)
	}
	want := []string{"live", "manual", "shared"}
	if len(got) != len(want) {
		t.Fatalf("mergeNamespaceList() = %v, want names %v", got, want)
	}
	for i := range want {
		if got[i].Name != want[i] || got[i].Tenant != "alpha" {
			t.Fatalf("mergeNamespaceList()[%d] = %+v, want alpha/%s", i, got[i], want[i])
		}
	}
}

func TestMergeNamespaceListAPIErrorDegradesToCustomForTenant(t *testing.T) {
	apiErr := errors.New("GET /admin/v2/namespaces/alpha: HTTP 403: unauthorized")
	got, err := mergeNamespaceList("alpha", nil, apiErr, []string{"alpha/manual", "beta/other"})
	if err != nil {
		t.Fatalf("mergeNamespaceList() expected degrade to custom, got error: %v", err)
	}
	if len(got) != 1 || got[0].FullName != "alpha/manual" {
		t.Fatalf("mergeNamespaceList() = %v, want alpha/manual", got)
	}
}

func TestMergeNamespaceListAPIErrorNoMatchingCustomReturnsError(t *testing.T) {
	apiErr := errors.New("GET /admin/v2/namespaces/alpha: HTTP 403: unauthorized")
	got, err := mergeNamespaceList("alpha", nil, apiErr, []string{"beta/other"})
	if err == nil {
		t.Fatal("mergeNamespaceList() expected error without a matching custom namespace")
	}
	if got != nil || !errors.Is(err, apiErr) {
		t.Fatalf("mergeNamespaceList() = %v, %v; want nil, %v", got, err, apiErr)
	}
}

func TestBuildNamespaceListResultPreservesFallbackAndWarning(t *testing.T) {
	apiErr := errors.New("GET /admin/v2/namespaces/alpha: HTTP 403: unauthorized")
	got, err := buildNamespaceListResult("alpha", nil, apiErr, []string{"alpha/manual"})
	if err != nil {
		t.Fatalf("buildNamespaceListResult() error = %v", err)
	}
	if len(got.Namespaces) != 1 || got.Namespaces[0].FullName != "alpha/manual" || got.Warning != apiErr.Error() {
		t.Fatalf("buildNamespaceListResult() = %+v, want alpha/manual fallback and warning %q", got, apiErr)
	}
}
