import type { Topic } from '../model/types'

const BROKER_ID_NAMESPACE_PATTERN = /^[^:]+:\d+$/
const PHYSICAL_PARTITION_SUFFIX = /-partition-\d+$/
const EVENT_SYSTEM_TOPIC_NAMES = new Set([
  '__change_events',
  '__transaction_buffer_snapshot',
  '__transaction_buffer_snapshot_segments',
  '__transaction_buffer_snapshot_indexes',
])
const TRANSACTION_PENDING_ACK_SUFFIX = '__transaction_pending_ack'

function partitionedTopicName(name: string): string {
  return name.replace(PHYSICAL_PARTITION_SUFFIX, '')
}

export function isPulsarSystemTenant(tenant: string): boolean {
  return tenant.trim() === 'sla-monitor'
}

export function isPulsarSystemNamespace(tenant: string, namespace: string): boolean {
  const tenantName = tenant.trim()
  const namespaceName = namespace.trim()

  if (tenantName === 'pulsar' && namespaceName === 'system') return true
  if (tenantName === 'public' && namespaceName === 'functions') return true
  if (tenantName === 'pulsar' && BROKER_ID_NAMESPACE_PATTERN.test(namespaceName)) return true
  if (tenantName === 'sla-monitor' && BROKER_ID_NAMESPACE_PATTERN.test(namespaceName)) return true

  return false
}

export function isPulsarSystemTopic(topic: Pick<Topic, 'tenant' | 'namespace' | 'name'>): boolean {
  const tenant = topic.tenant.trim()
  const namespace = topic.namespace.trim()
  const name = partitionedTopicName(topic.name.trim())

  if (isPulsarSystemNamespace(tenant, namespace)) return true
  if (EVENT_SYSTEM_TOPIC_NAMES.has(name)) return true
  if (name.endsWith(TRANSACTION_PENDING_ACK_SUFFIX)) return true

  return false
}
