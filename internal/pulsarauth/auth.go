package pulsarauth

import (
	"fmt"
	"strings"

	"pulsardesk/internal/profile"
)

const StaticTokenMechanism = "OAUTHBEARER"

// StaticToken extracts the supported Pulsar auth token from the legacy SASL-shaped
// credential fields. Empty mechanism means unauthenticated.
func StaticToken(sasl profile.SASLConfig, secret string) (string, error) {
	mechanism := strings.ToUpper(strings.TrimSpace(sasl.Mechanism))
	switch mechanism {
	case "":
		return "", nil
	case StaticTokenMechanism:
		if strings.TrimSpace(sasl.OAuthTokenURL) != "" {
			return "", fmt.Errorf("OAuth2 token exchange is not supported yet; use a static token")
		}
		token := strings.TrimSpace(secret)
		if token == "" {
			return "", fmt.Errorf("token is required")
		}
		return token, nil
	default:
		return "", fmt.Errorf("Pulsar auth mechanism %q is not supported; use no auth or token", sasl.Mechanism)
	}
}
