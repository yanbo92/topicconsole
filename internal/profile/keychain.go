package profile

import (
	"fmt"

	keyring "github.com/zalando/go-keyring"
)

const keychainService = "pulsardesk"

func keychainKey(profileID string) string {
	return fmt.Sprintf("profile:%s:password", profileID)
}

func namedCredentialKey(profileID, credentialID string) string {
	return fmt.Sprintf("profile:%s:cred:%s:password", profileID, credentialID)
}

func namedCredentialAdminKey(profileID, credentialID string) string {
	return fmt.Sprintf("profile:%s:cred:%s:admin-password", profileID, credentialID)
}

func schemaRegistryKey(profileID string) string {
	return fmt.Sprintf("profile:%s:schema-registry", profileID)
}

// SavePassword stores the profile SASL password in the OS keychain.
func SavePassword(profileID, password string) error {
	return getStore().Set(keychainService, keychainKey(profileID), password)
}

// GetPassword retrieves the profile SASL password from the OS keychain.
// Returns ("", nil) if not set.
func GetPassword(profileID string) (string, error) {
	pw, err := getStore().Get(keychainService, keychainKey(profileID))
	if err == keyring.ErrNotFound {
		return "", nil
	}
	return pw, err
}

// DeletePassword removes the profile password from the OS keychain.
func DeletePassword(profileID string) error {
	err := getStore().Delete(keychainService, keychainKey(profileID))
	if err == keyring.ErrNotFound {
		return nil
	}
	return err
}

// SaveSchemaRegistryPassword stores the Schema Registry HTTP Basic password in the OS keychain.
func SaveSchemaRegistryPassword(profileID, password string) error {
	return getStore().Set(keychainService, schemaRegistryKey(profileID), password)
}

// GetSchemaRegistryPassword retrieves the Schema Registry password from the OS keychain.
// Returns ("", nil) if not set.
func GetSchemaRegistryPassword(profileID string) (string, error) {
	pw, err := getStore().Get(keychainService, schemaRegistryKey(profileID))
	if err == keyring.ErrNotFound {
		return "", nil
	}
	return pw, err
}

// DeleteSchemaRegistryPassword removes the Schema Registry password from the OS keychain.
func DeleteSchemaRegistryPassword(profileID string) error {
	err := getStore().Delete(keychainService, schemaRegistryKey(profileID))
	if err == keyring.ErrNotFound {
		return nil
	}
	return err
}

// SaveNamedCredentialPassword stores a named credential SASL password in the OS keychain.
func SaveNamedCredentialPassword(profileID, credentialID, password string) error {
	return getStore().Set(keychainService, namedCredentialKey(profileID, credentialID), password)
}

// GetNamedCredentialPassword retrieves a named credential SASL password from the OS keychain.
// Returns ("", nil) if not set.
func GetNamedCredentialPassword(profileID, credentialID string) (string, error) {
	pw, err := getStore().Get(keychainService, namedCredentialKey(profileID, credentialID))
	if err == keyring.ErrNotFound {
		return "", nil
	}
	return pw, err
}

// DeleteNamedCredentialPassword removes a named credential password from the OS keychain.
func DeleteNamedCredentialPassword(profileID, credentialID string) error {
	err := getStore().Delete(keychainService, namedCredentialKey(profileID, credentialID))
	if err == keyring.ErrNotFound {
		return nil
	}
	return err
}

// SaveNamedCredentialAdminPassword stores a named credential admin token in the OS keychain.
func SaveNamedCredentialAdminPassword(profileID, credentialID, password string) error {
	return getStore().Set(keychainService, namedCredentialAdminKey(profileID, credentialID), password)
}

// GetNamedCredentialAdminPassword retrieves a named credential admin token from the OS keychain.
// Returns ("", nil) if not set.
func GetNamedCredentialAdminPassword(profileID, credentialID string) (string, error) {
	pw, err := getStore().Get(keychainService, namedCredentialAdminKey(profileID, credentialID))
	if err == keyring.ErrNotFound {
		return "", nil
	}
	return pw, err
}

// DeleteNamedCredentialAdminPassword removes a named credential admin token from the OS keychain.
func DeleteNamedCredentialAdminPassword(profileID, credentialID string) error {
	err := getStore().Delete(keychainService, namedCredentialAdminKey(profileID, credentialID))
	if err == keyring.ErrNotFound {
		return nil
	}
	return err
}
