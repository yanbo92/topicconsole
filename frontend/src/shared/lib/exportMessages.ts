import type { PulsarMessage } from '@entities/message'
import { SaveMessageExport, SaveMessageExportFiles } from '@shared/api'
import { readJsonValueOnlyExport } from '@shared/lib/useJsonValueOnlyExport'
import { serializeMessageJson } from '@shared/lib/serializeMessageJson'

export type MessageExportFormat = 'json-files' | 'jsonl' | 'csv'

export function exportAsJsonFiles(messages: PulsarMessage[], topic: string): Promise<boolean> {
  const jsonValueOnly = readJsonValueOnlyExport()
  const files = messages.map((message, index) => ({
    filename: messageJsonFilename(message, index),
    content: serializeMessageJson(message, jsonValueOnly),
  }))
  return SaveMessageExportFiles(topic, files)
}

export function exportAsJsonl(messages: PulsarMessage[], topic: string): Promise<boolean> {
  const data = `${messages.map((message) => JSON.stringify(message)).join('\n')}\n`
  return SaveMessageExport(topic, 'jsonl', data)
}

export function exportAsCsv(messages: PulsarMessage[], topic: string): Promise<boolean> {
  const escape = (s: string) => `"${s.replace(/"/g, '""')}"`
  const header = 'partition,ledgerId,entryId,batchIdx,timestamp,key,value,headers'
  const rows = messages.map((m) =>
    [
      m.partition,
      m.ledgerId,
      m.entryId,
      m.batchIdx,
      escape(m.timestamp),
      escape(m.key),
      escape(m.value),
      escape(JSON.stringify(m.headers)),
    ].join(','),
  )
  return SaveMessageExport(topic, 'csv', [header, ...rows].join('\n'))
}

function messageJsonFilename(message: PulsarMessage, index: number): string {
  const sequence = String(index + 1).padStart(6, '0')
  const batch = message.batchIdx >= 0 ? String(message.batchIdx) : 'none'
  return `${sequence}-partition-${message.partition}-ledger-${message.ledgerId}-entry-${message.entryId}-batch-${batch}.json`
}
