export interface PulsarMessage {
  topic: string
  partition: number
  ledgerId: number
  entryId: number
  batchIdx: number
  key: string
  value: string
  detailValue?: string
  avroDecodeError?: string
  avroDecodeNotice?: string
  timestamp: string // ISO 8601
  headers: Array<{ key: string; value: string }>
}
