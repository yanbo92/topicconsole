export interface SearchMatch {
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
  timestamp: string
  headers: { key: string; value: string }[]
}

export interface SearchProgress {
  scanned: number
  totalEst: number
  matched: number
  done: boolean
  error?: string
}

export interface SearchSession {
  id: string
  profileId: string
  profileName: string
  topic: string
  matches: SearchMatch[]
  progress: SearchProgress | null
}
