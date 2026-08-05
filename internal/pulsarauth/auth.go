package pulsarauth

import (
	"fmt"
	"strings"

	"github.com/yanbo92/topicconsole/internal/profile"
)

const StaticTokenMode = profile.AuthModeToken

// StaticToken extracts the supported Pulsar auth token. Empty/NONE mode means
// unauthenticated.
func StaticToken(auth profile.AuthConfig, secret string) (string, error) {
	mode := strings.ToUpper(strings.TrimSpace(auth.Mode))
	switch mode {
	case "", profile.AuthModeNone:
		return "", nil
	case StaticTokenMode:
		token := strings.TrimSpace(secret)
		if token == "" {
			return "", fmt.Errorf("token is required")
		}
		return token, nil
	default:
		return "", fmt.Errorf("Pulsar auth mode %q is not supported; use no auth or token", auth.Mode)
	}
}
