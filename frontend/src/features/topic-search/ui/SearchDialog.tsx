import { useState } from 'react'
import { Loader2, Search } from 'lucide-react'

import { useI18n } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Label } from '@/shared/ui/label'
import { Input } from '@/shared/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'

import { StartSearch, type search } from '@shared/api'
import type { ValueFilterMode } from '@entities/message'
import { useSearchStore } from '@entities/search'
import { useAvroDecodeOptions } from '@/shared/lib/useAvroDecodeOptions'

interface Props {
  profileId: string
  profileName: string
  topic: string
  open: boolean
  onOpenChange: (v: boolean) => void
}

export function SearchDialog({
  profileId,
  profileName,
  topic,
  open,
  onOpenChange,
}: Props) {
  const [keyPattern, setKeyPattern] = useState('')
  const [valuePattern, setValuePattern] = useState('')
  const [valueMode, setValueMode] = useState<ValueFilterMode>('contains')
  const [timestampFrom, setTimestampFrom] = useState('')
  const [timestampTo, setTimestampTo] = useState('')
  const [maxResults, setMaxResults] = useState('1000')
  const [maxScan, setMaxScan] = useState('1000000')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t } = useI18n()
  const { options: avroDecodeOptions } = useAvroDecodeOptions()

  const addSession = useSearchStore((s) => s.addSession)

  const hasPattern = keyPattern.trim() !== '' || valuePattern.trim() !== ''
  const hasTimeBound = timestampFrom !== '' || timestampTo !== ''
  const hasCriteria = hasPattern || hasTimeBound

  const handleStart = async () => {
    if (!hasCriteria) {
      setError('At least one pattern or publish time bound is required')
      return
    }

    const fromMs = toUnixMillis(timestampFrom)
    const toMs = toUnixMillis(timestampTo)
    if ((timestampFrom && fromMs === undefined) || (timestampTo && toMs === undefined)) {
      setError('Invalid publish time range')
      return
    }
    if (fromMs !== undefined && toMs !== undefined && toMs < fromMs) {
      setError('Publish time To must be after From')
      return
    }

    setLoading(true)
    setError(null)
    try {
      const req = {
        topic,
        keyPattern: keyPattern.trim(),
        valuePattern: valuePattern.trim(),
        partitions: [] as number[],
        timestampFrom: fromMs,
        timestampTo: toMs,
        maxResults: parseInt(maxResults, 10) || 1000,
        maxScan: parseInt(maxScan, 10) || 1_000_000,
        valueMode,
        decodeOptions: avroDecodeOptions,
      } as search.SearchRequest

      const sessionId = await StartSearch(profileId, req)
      addSession({
        id: sessionId,
        profileId,
        profileName,
        topic,
      })
      onOpenChange(false)
    } catch (err) {
      setError(String(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Search className="h-4 w-4 text-primary" />
            {t('Search Topic')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>
              <span className="font-medium text-foreground/80">{profileName}</span>
              {' / '}
              <span className="font-mono break-all">{topic}</span>
            </p>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('Key Pattern')}</Label>
            <Input
              placeholder={t('key contains…')}
              value={keyPattern}
              onChange={(e) => setKeyPattern(e.target.value)}
              className="h-8 text-xs font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('Value Pattern')}</Label>
            <Select value={valueMode} onValueChange={(value) => setValueMode(value as ValueFilterMode)}>
              <SelectTrigger className="h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="contains" className="text-xs">{t('Contains')}</SelectItem>
                <SelectItem value="jsonpath" className="text-xs">{t('JSONPath')}</SelectItem>
                <SelectItem value="jmespath" className="text-xs">{t('JMESPath')}</SelectItem>
              </SelectContent>
            </Select>
            <Input
              placeholder={valueMode === 'contains' ? t('value contains…') : valueMode === 'jsonpath' ? '$.user.name' : 'user.name'}
              value={valuePattern}
              onChange={(e) => setValuePattern(e.target.value)}
              className="h-8 text-xs font-mono"
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">{t('Publish Time Range')}</Label>
            <div className="grid grid-cols-2 gap-3">
              <Input
                type="datetime-local"
                step="1"
                value={timestampFrom}
                onChange={(e) => setTimestampFrom(e.target.value)}
                className="h-8 text-xs font-mono"
                aria-label={t('Publish time from')}
              />
              <Input
                type="datetime-local"
                step="1"
                value={timestampTo}
                onChange={(e) => setTimestampTo(e.target.value)}
                className="h-8 text-xs font-mono"
                aria-label={t('Publish time to')}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">{t('Max Results')}</Label>
              <Input
                type="number"
                min={1}
                value={maxResults}
                onChange={(e) => setMaxResults(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">{t('Max Scan')}</Label>
              <Input
                type="number"
                min={1}
                value={maxScan}
                onChange={(e) => setMaxScan(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('Cancel')}
          </Button>
          <Button onClick={handleStart} disabled={loading || !hasCriteria}>
            {loading && <Loader2 className="animate-spin" />}
            {t('Start Search')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function toUnixMillis(value: string): number | undefined {
  if (!value) return undefined
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? undefined : ms
}
