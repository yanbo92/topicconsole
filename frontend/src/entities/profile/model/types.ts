export interface AuthConfig {
  mode: string // '' | NONE | TOKEN
}

export interface TLSConfig {
  enabled: boolean
  insecureSkipVerify: boolean
  caCertPath: string
  clientCertPath: string
  clientKeyPath: string
}

export interface NamedCredential {
  id: string
  name: string
  auth: AuthConfig
  token?: string
  adminAuthMode?: string
  adminAuth?: AuthConfig
  adminToken?: string
}

export interface TopicGroup {
  id: string
  name: string
  topics: string[]
}

export interface AvroSchemaMapping {
  topicPattern: string
  schemaPath: string
}

export interface PulsarConfig {
  serviceURL?: string
  adminURL?: string
}

export interface DiscoveryMetadata {
  connectorId: string
  inputs?: Record<string, string>
  ssh?: DiscoverySSHAuth
  lastRunAt?: string
}

export interface DiscoverySSHAuth {
  mode?: string
  password?: string
  privateKeyPath?: string
  passphrase?: string
}

export interface Profile {
  id: string
  name: string
  pulsar?: PulsarConfig
  auth: AuthConfig
  token?: string
  tls: TLSConfig
  credentials?: NamedCredential[]
  activeCredentialID?: string
  topicGroups?: TopicGroup[]
  pinnedTopics?: string[]
  pinnedTenants?: string[]
  customTenants?: string[]
  customNamespaces?: string[]
  avroSchemas?: AvroSchemaMapping[]
  discovery?: DiscoveryMetadata
}

export function emptyProfile(): Profile {
  return {
    id: '',
    name: '',
    pulsar: {},
    auth: { mode: 'NONE' },
    tls: {
      enabled: false,
      insecureSkipVerify: false,
      caCertPath: '',
      clientCertPath: '',
      clientKeyPath: '',
    },
    credentials: [],
    topicGroups: [],
    pinnedTopics: [],
    pinnedTenants: [],
    customTenants: [],
    customNamespaces: [],
    avroSchemas: [],
  }
}
