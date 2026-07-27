import type { PulsarMessage } from '@entities/message'

export function serializeMessageJson(message: PulsarMessage, jsonValueOnly: boolean): string {
  if (jsonValueOnly) {
    try {
      return JSON.stringify(JSON.parse(message.detailValue ?? message.value), null, 2)
    } catch {
      // Non-JSON values retain the message envelope so every output file stays valid JSON.
    }
  }
  return JSON.stringify(message, null, 2)
}
