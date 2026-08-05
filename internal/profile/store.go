package profile

import (
	"encoding/json"
	"fmt"
	"os"
	"strings"
	"sync"

	"github.com/google/uuid"
	"github.com/yanbo92/topicconsole/internal/apperr"
	"github.com/yanbo92/topicconsole/internal/config"
)

type storeData struct {
	ActiveProfileID string    `json:"activeConnectionID"`
	Profiles        []Profile `json:"connections"`
}

// Store is a thread-safe CRUD store for profiles backed by a JSON file.
type Store struct {
	path string
	mu   sync.RWMutex
	data storeData
}

// NewStore creates a Store, loading existing data from disk.
func NewStore() (*Store, error) {
	path, err := config.ConnectionsFilePath()
	if err != nil {
		return nil, fmt.Errorf("profiles store: %w", err)
	}
	s := &Store{path: path}
	if err := s.load(); err != nil {
		return nil, err
	}
	return s, nil
}

// Path returns the backing JSON file path for this store.
func (s *Store) Path() string {
	return s.path
}

func (s *Store) load() error {
	data, err := os.ReadFile(s.path)
	if os.IsNotExist(err) {
		s.data = storeData{}
		return nil
	}
	if err != nil {
		return fmt.Errorf("read profiles: %w", err)
	}
	return json.Unmarshal(data, &s.data)
}

// save writes atomically: write to .tmp then rename.
func (s *Store) save() error {
	data, err := json.MarshalIndent(s.data, "", "  ")
	if err != nil {
		return err
	}
	tmp := s.path + ".tmp"
	if err := os.WriteFile(tmp, data, 0o600); err != nil {
		return fmt.Errorf("write profiles tmp: %w", err)
	}
	return os.Rename(tmp, s.path)
}

// List returns a copy of all profiles.
func (s *Store) List() []Profile {
	s.mu.RLock()
	defer s.mu.RUnlock()
	result := make([]Profile, len(s.data.Profiles))
	copy(result, s.data.Profiles)
	return result
}

// Reorder replaces the stored profile order with the supplied complete ID list.
func (s *Store) Reorder(ids []string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(ids) != len(s.data.Profiles) {
		return apperr.Validation("profile order", "must include every profile")
	}
	byID := make(map[string]Profile, len(s.data.Profiles))
	for _, p := range s.data.Profiles {
		byID[p.ID] = p
	}
	next := make([]Profile, 0, len(s.data.Profiles))
	seen := make(map[string]bool, len(ids))
	for _, id := range ids {
		if seen[id] {
			return apperr.Validation("profile order", "duplicate profile ID")
		}
		p, ok := byID[id]
		if !ok {
			return apperr.NotFound("profile", id)
		}
		seen[id] = true
		next = append(next, p)
	}
	s.data.Profiles = next
	return s.save()
}

// Get returns a copy of the profile with the given id.
func (s *Store) Get(id string) (*Profile, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == id {
			p := s.data.Profiles[i]
			return &p, nil
		}
	}
	return nil, apperr.NotFound("profile", id)
}

// ActiveProfile returns the currently active profile, or nil if none exist.
func (s *Store) ActiveProfile() (*Profile, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	if len(s.data.Profiles) == 0 {
		return nil, nil
	}
	id := s.data.ActiveProfileID
	if id == "" {
		p := s.data.Profiles[0]
		return &p, nil
	}
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == id {
			p := s.data.Profiles[i]
			return &p, nil
		}
	}
	return nil, nil
}

// ActiveProfileID returns the active profile ID.
func (s *Store) ActiveProfileID() string {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return s.data.ActiveProfileID
}

// Create adds a new profile. Assigns a UUID if ID is empty.
func (s *Store) Create(p Profile) (Profile, error) {
	var err error
	p, err = normalizeProfile(p)
	if err != nil {
		return Profile{}, err
	}
	p.ID = strings.TrimSpace(p.ID)
	s.mu.Lock()
	defer s.mu.Unlock()
	if p.ID == "" {
		p.ID = uuid.NewString()
	}
	for _, existing := range s.data.Profiles {
		if existing.ID == p.ID {
			return Profile{}, apperr.Validation("profile ID", fmt.Sprintf("%q already exists", p.ID))
		}
	}
	s.data.Profiles = append(s.data.Profiles, p)
	if s.data.ActiveProfileID == "" {
		s.data.ActiveProfileID = p.ID
	}
	return p, s.save()
}

// ImportBatch appends profiles with one save. The entire in-memory update is
// rolled back if persistence fails.
func (s *Store) ImportBatch(profiles []Profile) error {
	if len(profiles) == 0 {
		return nil
	}

	normalized := make([]Profile, len(profiles))
	batchIDs := make(map[string]struct{}, len(profiles))
	for i, p := range profiles {
		var err error
		normalized[i], err = normalizeProfile(p)
		if err != nil {
			return err
		}
		normalized[i].ID = strings.TrimSpace(normalized[i].ID)
		if normalized[i].ID == "" {
			return apperr.Required("profile ID")
		}
		if _, exists := batchIDs[normalized[i].ID]; exists {
			return apperr.Validation("profile ID", fmt.Sprintf("duplicate %q", normalized[i].ID))
		}
		batchIDs[normalized[i].ID] = struct{}{}
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	for _, existing := range s.data.Profiles {
		if _, conflicts := batchIDs[existing.ID]; conflicts {
			return apperr.Validation("profile ID", fmt.Sprintf("%q already exists", existing.ID))
		}
	}

	previous := storeData{
		ActiveProfileID: s.data.ActiveProfileID,
		Profiles:        append([]Profile(nil), s.data.Profiles...),
	}
	s.data.Profiles = append(s.data.Profiles, normalized...)
	if s.data.ActiveProfileID == "" {
		s.data.ActiveProfileID = normalized[0].ID
	}
	if err := s.save(); err != nil {
		s.data = previous
		return err
	}
	return nil
}

// Update replaces the profile with matching ID.
func (s *Store) Update(p Profile) error {
	var err error
	p, err = normalizeProfile(p)
	if err != nil {
		return err
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == p.ID {
			s.data.Profiles[i] = p
			return s.save()
		}
	}
	return apperr.NotFound("profile", p.ID)
}

func normalizeProfile(p Profile) (Profile, error) {
	p.Name = strings.TrimSpace(p.Name)
	if p.Name == "" {
		return Profile{}, apperr.Required("profile name")
	}
	if p.Credentials == nil {
		p.Credentials = []NamedCredential{}
	}
	if p.TopicGroups == nil {
		p.TopicGroups = []TopicGroup{}
	}
	if p.PinnedTopics == nil {
		p.PinnedTopics = []string{}
	}
	if p.PinnedTenants == nil {
		p.PinnedTenants = []string{}
	}
	if p.CustomTenants == nil {
		p.CustomTenants = []string{}
	}
	if p.CustomNamespaces == nil {
		p.CustomNamespaces = []string{}
	}
	if p.AvroSchemas == nil {
		p.AvroSchemas = []AvroSchemaMapping{}
	}
	return p, nil
}

// Delete removes a profile. If it was active, promotes the next profile.
func (s *Store) Delete(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i, p := range s.data.Profiles {
		if p.ID == id {
			s.data.Profiles = append(s.data.Profiles[:i], s.data.Profiles[i+1:]...)
			if s.data.ActiveProfileID == id {
				s.data.ActiveProfileID = ""
				if len(s.data.Profiles) > 0 {
					s.data.ActiveProfileID = s.data.Profiles[0].ID
				}
			}
			return s.save()
		}
	}
	return apperr.NotFound("profile", id)
}

// SetActive marks the given profile as active.
func (s *Store) SetActive(id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for _, p := range s.data.Profiles {
		if p.ID == id {
			s.data.ActiveProfileID = id
			return s.save()
		}
	}
	return apperr.NotFound("profile", id)
}

// AddCredential appends a named credential to a profile. Assigns a UUID if ID is empty.
func (s *Store) AddCredential(profileID string, c NamedCredential) (NamedCredential, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if c.ID == "" {
		c.ID = uuid.NewString()
	}
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == profileID {
			s.data.Profiles[i].Credentials = append(s.data.Profiles[i].Credentials, c)
			return c, s.save()
		}
	}
	return NamedCredential{}, apperr.NotFound("profile", profileID)
}

// SetCredentialToken updates a named credential's client token.
func (s *Store) SetCredentialToken(profileID, credentialID, token string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID != profileID {
			continue
		}
		for k := range s.data.Profiles[i].Credentials {
			if s.data.Profiles[i].Credentials[k].ID == credentialID {
				s.data.Profiles[i].Credentials[k].Token = token
				return s.save()
			}
		}
		return apperr.NotFound("credential", credentialID)
	}
	return apperr.NotFound("profile", profileID)
}

// SetCredentialAdminToken updates a named credential's separate admin token.
func (s *Store) SetCredentialAdminToken(profileID, credentialID, token string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID != profileID {
			continue
		}
		for k := range s.data.Profiles[i].Credentials {
			if s.data.Profiles[i].Credentials[k].ID == credentialID {
				s.data.Profiles[i].Credentials[k].AdminToken = token
				return s.save()
			}
		}
		return apperr.NotFound("credential", credentialID)
	}
	return apperr.NotFound("profile", profileID)
}

// DeleteCredential removes a named credential from a profile.
func (s *Store) DeleteCredential(profileID, credentialID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == profileID {
			creds := s.data.Profiles[i].Credentials
			for k, c := range creds {
				if c.ID == credentialID {
					s.data.Profiles[i].Credentials = append(creds[:k], creds[k+1:]...)
					if s.data.Profiles[i].ActiveCredentialID == credentialID {
						s.data.Profiles[i].ActiveCredentialID = ""
					}
					return s.save()
				}
			}
			return apperr.NotFound("credential", credentialID)
		}
	}
	return apperr.NotFound("profile", profileID)
}

// SetActiveCredential sets the active credential ID for a profile.
func (s *Store) SetActiveCredential(profileID, credentialID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == profileID {
			found := false
			for _, c := range s.data.Profiles[i].Credentials {
				if c.ID == credentialID {
					found = true
					break
				}
			}
			if !found {
				return apperr.NotFound("credential", credentialID)
			}
			s.data.Profiles[i].ActiveCredentialID = credentialID
			return s.save()
		}
	}
	return apperr.NotFound("profile", profileID)
}

// ClearActiveCredential resets the active credential for a profile back to default profile-level auth.
func (s *Store) ClearActiveCredential(profileID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == profileID {
			s.data.Profiles[i].ActiveCredentialID = ""
			return s.save()
		}
	}
	return apperr.NotFound("profile", profileID)
}

// SaveTopicGroup creates or updates a topic group for a profile (upsert by ID).
func (s *Store) SaveTopicGroup(profileID string, g TopicGroup) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if g.ID == "" {
		g.ID = uuid.NewString()
	}
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == profileID {
			groups := s.data.Profiles[i].TopicGroups
			for k := range groups {
				if groups[k].ID == g.ID {
					s.data.Profiles[i].TopicGroups[k] = g
					return s.save()
				}
			}
			s.data.Profiles[i].TopicGroups = append(groups, g)
			return s.save()
		}
	}
	return apperr.NotFound("profile", profileID)
}

// DeleteTopicGroup removes a topic group from a profile.
func (s *Store) DeleteTopicGroup(profileID, groupID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == profileID {
			groups := s.data.Profiles[i].TopicGroups
			for k, tg := range groups {
				if tg.ID == groupID {
					s.data.Profiles[i].TopicGroups = append(groups[:k], groups[k+1:]...)
					return s.save()
				}
			}
			return apperr.NotFound("topic group", groupID)
		}
	}
	return apperr.NotFound("profile", profileID)
}

// PinTopic adds a topic to the profile's pinned list (if not already pinned).
func (s *Store) PinTopic(profileID, topic string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == profileID {
			for _, t := range s.data.Profiles[i].PinnedTopics {
				if t == topic {
					return nil
				}
			}
			s.data.Profiles[i].PinnedTopics = append(s.data.Profiles[i].PinnedTopics, topic)
			return s.save()
		}
	}
	return apperr.NotFound("profile", profileID)
}

// UnpinTopic removes a topic from the profile's pinned list.
func (s *Store) UnpinTopic(profileID, topic string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID == profileID {
			pinned := s.data.Profiles[i].PinnedTopics
			for k, t := range pinned {
				if t == topic {
					s.data.Profiles[i].PinnedTopics = append(pinned[:k], pinned[k+1:]...)
					return s.save()
				}
			}
			return nil
		}
	}
	return apperr.NotFound("profile", profileID)
}

// PinTenant adds a tenant to the profile's pinned list (if not already pinned)
// so it sorts to the top of the sidebar tree.
func (s *Store) PinTenant(profileID, tenant string) error {
	tenant = strings.TrimSpace(tenant)
	if tenant == "" {
		return apperr.Required("tenant")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID != profileID {
			continue
		}
		for _, t := range s.data.Profiles[i].PinnedTenants {
			if t == tenant {
				return nil
			}
		}
		s.data.Profiles[i].PinnedTenants = append(s.data.Profiles[i].PinnedTenants, tenant)
		return s.save()
	}
	return apperr.NotFound("profile", profileID)
}

// UnpinTenant removes a tenant from the profile's pinned list.
func (s *Store) UnpinTenant(profileID, tenant string) error {
	tenant = strings.TrimSpace(tenant)
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID != profileID {
			continue
		}
		pinned := s.data.Profiles[i].PinnedTenants
		for k, t := range pinned {
			if t == tenant {
				s.data.Profiles[i].PinnedTenants = append(pinned[:k], pinned[k+1:]...)
				return s.save()
			}
		}
		return nil
	}
	return apperr.NotFound("profile", profileID)
}

// AddCustomTenant adds a user-entered tenant to a profile (trimmed, deduped).
// It lets tokens without ListTenants permission still browse a tenant's
// namespaces and topics.
func (s *Store) AddCustomTenant(profileID, tenant string) error {
	tenant = strings.TrimSpace(tenant)
	if tenant == "" {
		return apperr.Required("tenant")
	}
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID != profileID {
			continue
		}
		for _, t := range s.data.Profiles[i].CustomTenants {
			if t == tenant {
				return nil
			}
		}
		s.data.Profiles[i].CustomTenants = append(s.data.Profiles[i].CustomTenants, tenant)
		return s.save()
	}
	return apperr.NotFound("profile", profileID)
}

// RemoveCustomTenant removes a user-entered tenant from a profile.
func (s *Store) RemoveCustomTenant(profileID, tenant string) error {
	tenant = strings.TrimSpace(tenant)
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID != profileID {
			continue
		}
		changed := false
		tenants := s.data.Profiles[i].CustomTenants[:0]
		for _, existing := range s.data.Profiles[i].CustomTenants {
			if existing == tenant {
				changed = true
				continue
			}
			tenants = append(tenants, existing)
		}
		s.data.Profiles[i].CustomTenants = tenants

		prefix := tenant + "/"
		namespaces := s.data.Profiles[i].CustomNamespaces[:0]
		for _, fullName := range s.data.Profiles[i].CustomNamespaces {
			if strings.HasPrefix(fullName, prefix) {
				changed = true
				continue
			}
			namespaces = append(namespaces, fullName)
		}
		s.data.Profiles[i].CustomNamespaces = namespaces
		if changed {
			return s.save()
		}
		return nil
	}
	return apperr.NotFound("profile", profileID)
}

// AddCustomNamespace adds a user-entered tenant/namespace pair to a profile.
func (s *Store) AddCustomNamespace(profileID, tenant, namespace string) error {
	tenant = strings.TrimSpace(tenant)
	namespace = strings.TrimSpace(namespace)
	if tenant == "" {
		return apperr.Required("tenant")
	}
	if namespace == "" {
		return apperr.Required("namespace")
	}
	fullName := tenant + "/" + namespace

	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID != profileID {
			continue
		}
		for _, existing := range s.data.Profiles[i].CustomNamespaces {
			if existing == fullName {
				return nil
			}
		}
		s.data.Profiles[i].CustomNamespaces = append(s.data.Profiles[i].CustomNamespaces, fullName)
		return s.save()
	}
	return apperr.NotFound("profile", profileID)
}

// RemoveCustomNamespace removes a user-entered tenant/namespace pair.
func (s *Store) RemoveCustomNamespace(profileID, tenant, namespace string) error {
	fullName := strings.TrimSpace(tenant) + "/" + strings.TrimSpace(namespace)
	s.mu.Lock()
	defer s.mu.Unlock()
	for i := range s.data.Profiles {
		if s.data.Profiles[i].ID != profileID {
			continue
		}
		custom := s.data.Profiles[i].CustomNamespaces
		for k, existing := range custom {
			if existing == fullName {
				s.data.Profiles[i].CustomNamespaces = append(custom[:k], custom[k+1:]...)
				return s.save()
			}
		}
		return nil
	}
	return apperr.NotFound("profile", profileID)
}
