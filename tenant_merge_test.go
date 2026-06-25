package main

import (
	"errors"
	"reflect"
	"testing"
)

func TestMergeTenantListAPISuccessMergesCustom(t *testing.T) {
	got, err := mergeTenantList([]string{"public", "sample"}, nil, []string{"alpha", "public"})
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
	got, err := mergeTenantList(nil, apiErr, []string{"alpha-app", "beta"})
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
	got, err := mergeTenantList(nil, apiErr, nil)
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
