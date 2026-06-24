import type { PulsarMessage } from '../model/types'

export function formatMessageEntry(message: PulsarMessage): string {
  const batchSuffix = message.batchIdx >= 0 ? `.${message.batchIdx}` : ''
  return `P${message.partition} · #${message.entryId}${batchSuffix}`
}

export function formatFullMessageId(message: PulsarMessage): string {
  const batchSuffix = message.batchIdx >= 0 ? `:${message.batchIdx}` : ''
  return `${message.ledgerId}:${message.entryId}${batchSuffix}`
}
