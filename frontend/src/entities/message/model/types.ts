export interface PulsarMessage {
  topic: string
  partition: number
  entryId: number
  key: string
  value: string
  timestamp: string // ISO 8601
  headers: Array<{ key: string; value: string }>
}
