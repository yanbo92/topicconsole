export namespace broker {
	
	export class CreateTopicRequest {
	    name: string;
	    partitions: number;
	    replicationFactor: number;
	
	    static createFrom(source: any = {}) {
	        return new CreateTopicRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.partitions = source["partitions"];
	        this.replicationFactor = source["replicationFactor"];
	    }
	}
	export class Namespace {
	    tenant: string;
	    name: string;
	    fullName: string;
	
	    static createFrom(source: any = {}) {
	        return new Namespace(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tenant = source["tenant"];
	        this.name = source["name"];
	        this.fullName = source["fullName"];
	    }
	}
	export class ProduceHeader {
	    key: string;
	    value: string;
	
	    static createFrom(source: any = {}) {
	        return new ProduceHeader(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.key = source["key"];
	        this.value = source["value"];
	    }
	}
	export class ProduceRequest {
	    topic: string;
	    partition: number;
	    key: string;
	    value: string;
	    headers: ProduceHeader[];
	
	    static createFrom(source: any = {}) {
	        return new ProduceRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.topic = source["topic"];
	        this.partition = source["partition"];
	        this.key = source["key"];
	        this.value = source["value"];
	        this.headers = this.convertValues(source["headers"], ProduceHeader);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class Topic {
	    fullName: string;
	    name: string;
	    tenant: string;
	    namespace: string;
	    partitions: number;
	
	    static createFrom(source: any = {}) {
	        return new Topic(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.fullName = source["fullName"];
	        this.name = source["name"];
	        this.tenant = source["tenant"];
	        this.namespace = source["namespace"];
	        this.partitions = source["partitions"];
	    }
	}

}

export namespace discovery {
	
	export class ConnectorDiagnostic {
	    severity: string;
	    summary: string;
	    detail: string;
	    startLine?: number;
	    startColumn?: number;
	    endLine?: number;
	    endColumn?: number;
	
	    static createFrom(source: any = {}) {
	        return new ConnectorDiagnostic(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.severity = source["severity"];
	        this.summary = source["summary"];
	        this.detail = source["detail"];
	        this.startLine = source["startLine"];
	        this.startColumn = source["startColumn"];
	        this.endLine = source["endLine"];
	        this.endColumn = source["endColumn"];
	    }
	}
	export class ConnectorInputInfo {
	    name: string;
	    required: boolean;
	    ask?: boolean;
	    default?: string;
	
	    static createFrom(source: any = {}) {
	        return new ConnectorInputInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.required = source["required"];
	        this.ask = source["ask"];
	        this.default = source["default"];
	    }
	}
	export class ConnectorInfo {
	    id: string;
	    name: string;
	    runtime: string;
	    inputs: ConnectorInputInfo[];
	
	    static createFrom(source: any = {}) {
	        return new ConnectorInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.runtime = source["runtime"];
	        this.inputs = this.convertValues(source["inputs"], ConnectorInputInfo);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class ConnectorSource {
	    filename: string;
	    source: string;
	    bundled: boolean;
	
	    static createFrom(source: any = {}) {
	        return new ConnectorSource(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filename = source["filename"];
	        this.source = source["source"];
	        this.bundled = source["bundled"];
	    }
	}
	export class ConnectorSourceInfo {
	    filename: string;
	    id?: string;
	    name?: string;
	    valid: boolean;
	    bundled: boolean;
	    diagnostics?: ConnectorDiagnostic[];
	
	    static createFrom(source: any = {}) {
	        return new ConnectorSourceInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filename = source["filename"];
	        this.id = source["id"];
	        this.name = source["name"];
	        this.valid = source["valid"];
	        this.bundled = source["bundled"];
	        this.diagnostics = this.convertValues(source["diagnostics"], ConnectorDiagnostic);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class ConnectorValidation {
	    valid: boolean;
	    id?: string;
	    name?: string;
	    diagnostics: ConnectorDiagnostic[];
	
	    static createFrom(source: any = {}) {
	        return new ConnectorValidation(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.valid = source["valid"];
	        this.id = source["id"];
	        this.name = source["name"];
	        this.diagnostics = this.convertValues(source["diagnostics"], ConnectorDiagnostic);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class CredentialInfo {
	    name: string;
	    tokenStatus: string;
	
	    static createFrom(source: any = {}) {
	        return new CredentialInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.name = source["name"];
	        this.tokenStatus = source["tokenStatus"];
	    }
	}
	export class Diff {
	    field: string;
	    state: string;
	
	    static createFrom(source: any = {}) {
	        return new Diff(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.field = source["field"];
	        this.state = source["state"];
	    }
	}
	export class SchemaMapInfo {
	    filename: string;
	    topicPattern: string;
	    schemaPath: string;
	
	    static createFrom(source: any = {}) {
	        return new SchemaMapInfo(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filename = source["filename"];
	        this.topicPattern = source["topicPattern"];
	        this.schemaPath = source["schemaPath"];
	    }
	}
	export class Preview {
	    id: string;
	    connectorId: string;
	    connectorName: string;
	    profileName: string;
	    serviceURL: string;
	    adminURL: string;
	    credentials: CredentialInfo[];
	    schemaCount: number;
	    schemaMappings: SchemaMapInfo[];
	    warnings: string[];
	    discoveryInputs: Record<string, string>;
	
	    static createFrom(source: any = {}) {
	        return new Preview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.connectorId = source["connectorId"];
	        this.connectorName = source["connectorName"];
	        this.profileName = source["profileName"];
	        this.serviceURL = source["serviceURL"];
	        this.adminURL = source["adminURL"];
	        this.credentials = this.convertValues(source["credentials"], CredentialInfo);
	        this.schemaCount = source["schemaCount"];
	        this.schemaMappings = this.convertValues(source["schemaMappings"], SchemaMapInfo);
	        this.warnings = source["warnings"];
	        this.discoveryInputs = source["discoveryInputs"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class RefreshPreview {
	    id: string;
	    profileId: string;
	    connectorId: string;
	    scopes: string[];
	    diffs: Diff[];
	    warnings: string[];
	
	    static createFrom(source: any = {}) {
	        return new RefreshPreview(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.profileId = source["profileId"];
	        this.connectorId = source["connectorId"];
	        this.scopes = source["scopes"];
	        this.diffs = this.convertValues(source["diffs"], Diff);
	        this.warnings = source["warnings"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class SSHAuth {
	    mode: string;
	    password?: string;
	    privateKeyPath?: string;
	    passphrase?: string;
	
	    static createFrom(source: any = {}) {
	        return new SSHAuth(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.mode = source["mode"];
	        this.password = source["password"];
	        this.privateKeyPath = source["privateKeyPath"];
	        this.passphrase = source["passphrase"];
	    }
	}
	export class RefreshRequest {
	    profileId: string;
	    scopes: string[];
	    inputs?: Record<string, string>;
	    ssh: SSHAuth;
	
	    static createFrom(source: any = {}) {
	        return new RefreshRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.profileId = source["profileId"];
	        this.scopes = source["scopes"];
	        this.inputs = source["inputs"];
	        this.ssh = this.convertValues(source["ssh"], SSHAuth);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class RunConnectorRequest {
	    connectorId: string;
	    inputs: Record<string, string>;
	    ssh: SSHAuth;
	
	    static createFrom(source: any = {}) {
	        return new RunConnectorRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.connectorId = source["connectorId"];
	        this.inputs = source["inputs"];
	        this.ssh = this.convertValues(source["ssh"], SSHAuth);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class SaveConnectorSourceRequest {
	    filename: string;
	    source: string;
	
	    static createFrom(source: any = {}) {
	        return new SaveConnectorSourceRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filename = source["filename"];
	        this.source = source["source"];
	    }
	}
	
	export class ValidateConnectorSourceRequest {
	    filename: string;
	    source: string;
	
	    static createFrom(source: any = {}) {
	        return new ValidateConnectorSourceRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filename = source["filename"];
	        this.source = source["source"];
	    }
	}

}

export namespace main {
	
	export class ExportSettingsResult {
	    cancelled: boolean;

	    static createFrom(source: any = {}) {
	        return new ExportSettingsResult(source);
	    }

	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.cancelled = source["cancelled"];
	    }
	}
	export class ImportSettingsResult {
	    cancelled: boolean;
	    imported: number;
	    skipped: number;

	    static createFrom(source: any = {}) {
	        return new ImportSettingsResult(source);
	    }

	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.cancelled = source["cancelled"];
	        this.imported = source["imported"];
	        this.skipped = source["skipped"];
	    }
	}
	export class MessageExportFile {
	    filename: string;
	    content: string;
	
	    static createFrom(source: any = {}) {
	        return new MessageExportFile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.filename = source["filename"];
	        this.content = source["content"];
	    }
	}
	export class NamespaceListResult {
	    namespaces: broker.Namespace[];
	    warning?: string;
	
	    static createFrom(source: any = {}) {
	        return new NamespaceListResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.namespaces = this.convertValues(source["namespaces"], broker.Namespace);
	        this.warning = source["warning"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class TenantListResult {
	    tenants: string[];
	    warning?: string;
	
	    static createFrom(source: any = {}) {
	        return new TenantListResult(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tenants = source["tenants"];
	        this.warning = source["warning"];
	    }
	}

}

export namespace messagefilter {

	export class Filter {
	    partition?: string;
	    entryIdMin?: string;
	    entryIdMax?: string;
	    timestampFrom?: number;
	    timestampTo?: number;
	    keyPattern?: string;
	    valuePattern?: string;
	    valueMode?: string;

	    static createFrom(source: any = {}) {
	        return new Filter(source);
	    }

	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.partition = source["partition"];
	        this.entryIdMin = source["entryIdMin"];
	        this.entryIdMax = source["entryIdMax"];
	        this.timestampFrom = source["timestampFrom"];
	        this.timestampTo = source["timestampTo"];
	        this.keyPattern = source["keyPattern"];
	        this.valuePattern = source["valuePattern"];
	        this.valueMode = source["valueMode"];
	    }
	}

}

export namespace profile {
	
	export class AuthConfig {
	    mode: string;
	
	    static createFrom(source: any = {}) {
	        return new AuthConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.mode = source["mode"];
	    }
	}
	export class AvroSchemaMapping {
	    topicPattern: string;
	    schemaPath: string;
	
	    static createFrom(source: any = {}) {
	        return new AvroSchemaMapping(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.topicPattern = source["topicPattern"];
	        this.schemaPath = source["schemaPath"];
	    }
	}
	export class DiscoverySSHAuth {
	    mode?: string;
	    password?: string;
	    privateKeyPath?: string;
	    passphrase?: string;
	
	    static createFrom(source: any = {}) {
	        return new DiscoverySSHAuth(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.mode = source["mode"];
	        this.password = source["password"];
	        this.privateKeyPath = source["privateKeyPath"];
	        this.passphrase = source["passphrase"];
	    }
	}
	export class DiscoveryMetadata {
	    connectorId: string;
	    inputs?: Record<string, string>;
	    ssh?: DiscoverySSHAuth;
	    lastRunAt?: string;
	
	    static createFrom(source: any = {}) {
	        return new DiscoveryMetadata(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.connectorId = source["connectorId"];
	        this.inputs = source["inputs"];
	        this.ssh = this.convertValues(source["ssh"], DiscoverySSHAuth);
	        this.lastRunAt = source["lastRunAt"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	export class NamedCredential {
	    id: string;
	    name: string;
	    auth: AuthConfig;
	    token?: string;
	    adminAuthMode?: string;
	    adminAuth?: AuthConfig;
	    adminToken?: string;
	
	    static createFrom(source: any = {}) {
	        return new NamedCredential(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.auth = this.convertValues(source["auth"], AuthConfig);
	        this.token = source["token"];
	        this.adminAuthMode = source["adminAuthMode"];
	        this.adminAuth = this.convertValues(source["adminAuth"], AuthConfig);
	        this.adminToken = source["adminToken"];
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	export class TopicGroup {
	    id: string;
	    name: string;
	    topics: string[];
	
	    static createFrom(source: any = {}) {
	        return new TopicGroup(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.topics = source["topics"];
	    }
	}
	export class TLSConfig {
	    enabled: boolean;
	    insecureSkipVerify: boolean;
	    caCertPath: string;
	    clientCertPath: string;
	    clientKeyPath: string;
	
	    static createFrom(source: any = {}) {
	        return new TLSConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.enabled = source["enabled"];
	        this.insecureSkipVerify = source["insecureSkipVerify"];
	        this.caCertPath = source["caCertPath"];
	        this.clientCertPath = source["clientCertPath"];
	        this.clientKeyPath = source["clientKeyPath"];
	    }
	}
	export class PulsarConfig {
	    serviceURL?: string;
	    adminURL?: string;
	
	    static createFrom(source: any = {}) {
	        return new PulsarConfig(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.serviceURL = source["serviceURL"];
	        this.adminURL = source["adminURL"];
	    }
	}
	export class Profile {
	    id: string;
	    name: string;
	    pulsar: PulsarConfig;
	    auth: AuthConfig;
	    token?: string;
	    tls: TLSConfig;
	    credentials?: NamedCredential[];
	    activeCredentialID?: string;
	    topicGroups?: TopicGroup[];
	    pinnedTopics?: string[];
	    pinnedTenants?: string[];
	    customTenants?: string[];
	    customNamespaces?: string[];
	    avroSchemas?: AvroSchemaMapping[];
	    discovery?: DiscoveryMetadata;
	
	    static createFrom(source: any = {}) {
	        return new Profile(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.pulsar = this.convertValues(source["pulsar"], PulsarConfig);
	        this.auth = this.convertValues(source["auth"], AuthConfig);
	        this.token = source["token"];
	        this.tls = this.convertValues(source["tls"], TLSConfig);
	        this.credentials = this.convertValues(source["credentials"], NamedCredential);
	        this.activeCredentialID = source["activeCredentialID"];
	        this.topicGroups = this.convertValues(source["topicGroups"], TopicGroup);
	        this.pinnedTopics = source["pinnedTopics"];
	        this.pinnedTenants = source["pinnedTenants"];
	        this.customTenants = source["customTenants"];
	        this.customNamespaces = source["customNamespaces"];
	        this.avroSchemas = this.convertValues(source["avroSchemas"], AvroSchemaMapping);
	        this.discovery = this.convertValues(source["discovery"], DiscoveryMetadata);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}
	
	

}

export namespace pulsarmeta {
	
	export class NamespaceTopicCount {
	    tenant: string;
	    namespace: string;
	    topicCount: number;
	
	    static createFrom(source: any = {}) {
	        return new NamespaceTopicCount(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tenant = source["tenant"];
	        this.namespace = source["namespace"];
	        this.topicCount = source["topicCount"];
	    }
	}
	export class Subscription {
	    fullTopicName: string;
	    topic: string;
	    tenant: string;
	    namespace: string;
	    name: string;
	    backlog: number;
	    consumerCount: number;
	
	    static createFrom(source: any = {}) {
	        return new Subscription(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.fullTopicName = source["fullTopicName"];
	        this.topic = source["topic"];
	        this.tenant = source["tenant"];
	        this.namespace = source["namespace"];
	        this.name = source["name"];
	        this.backlog = source["backlog"];
	        this.consumerCount = source["consumerCount"];
	    }
	}
	export class TopicStatsSummary {
	    tenant: string;
	    namespace: string;
	    topic: string;
	    producerCount: number;
	    subscriptionCount: number;
	    consumerCount: number;
	
	    static createFrom(source: any = {}) {
	        return new TopicStatsSummary(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tenant = source["tenant"];
	        this.namespace = source["namespace"];
	        this.topic = source["topic"];
	        this.producerCount = source["producerCount"];
	        this.subscriptionCount = source["subscriptionCount"];
	        this.consumerCount = source["consumerCount"];
	    }
	}

}

export namespace schema {
	
	export class DecodeOptions {
	    allowTrailingBytes: boolean;
	    applyTrailingFieldDefaults: boolean;
	
	    static createFrom(source: any = {}) {
	        return new DecodeOptions(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.allowTrailingBytes = source["allowTrailingBytes"];
	        this.applyTrailingFieldDefaults = source["applyTrailingFieldDefaults"];
	    }
	}

}

export namespace search {
	
	export class SearchRequest {
	    topic: string;
	    keyPattern: string;
	    valuePattern: string;
	    partitions: number[];
	    timestampFrom?: number;
	    timestampTo?: number;
	    maxResults: number;
	    maxScan: number;
	    valueMode: string;
	    decodeOptions?: schema.DecodeOptions;
	
	    static createFrom(source: any = {}) {
	        return new SearchRequest(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.topic = source["topic"];
	        this.keyPattern = source["keyPattern"];
	        this.valuePattern = source["valuePattern"];
	        this.partitions = source["partitions"];
	        this.timestampFrom = source["timestampFrom"];
	        this.timestampTo = source["timestampTo"];
	        this.maxResults = source["maxResults"];
	        this.maxScan = source["maxScan"];
	        this.valueMode = source["valueMode"];
	        this.decodeOptions = this.convertValues(source["decodeOptions"], schema.DecodeOptions);
	    }
	
		convertValues(a: any, classs: any, asMap: boolean = false): any {
		    if (!a) {
		        return a;
		    }
		    if (a.slice && a.map) {
		        return (a as any[]).map(elem => this.convertValues(elem, classs));
		    } else if ("object" === typeof a) {
		        if (asMap) {
		            for (const key of Object.keys(a)) {
		                a[key] = new classs(a[key]);
		            }
		            return a;
		        }
		        return new classs(a);
		    }
		    return a;
		}
	}

}

export namespace updater {
	
	export class Release {
	    tag_name: string;
	    name: string;
	    html_url: string;
	    body: string;
	
	    static createFrom(source: any = {}) {
	        return new Release(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.tag_name = source["tag_name"];
	        this.name = source["name"];
	        this.html_url = source["html_url"];
	        this.body = source["body"];
	    }
	}

}
