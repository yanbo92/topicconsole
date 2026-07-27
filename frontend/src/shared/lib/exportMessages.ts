import type { PulsarMessage } from '@entities/message'
import { SaveMessageExport } from '@shared/api'

export function exportAsJson(messages: PulsarMessage[], topic: string): Promise<boolean> {
  const data = JSON.stringify(messages, null, 2)
  return SaveMessageExport(topic, 'json', data)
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
