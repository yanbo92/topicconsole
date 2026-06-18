import { useState } from 'react'
import { Loader2, Radio } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Label } from '@/shared/ui/label'

import { StartObserver } from '@shared/api'
import { useSessionStore } from '@entities/session'
import { useI18n } from '@/shared/lib/i18n'

type StartMode = 'latest' | 'earliest'

interface Props {
  profileId: string
  profileName: string
  topic: string
  open: boolean
  onOpenChange: (v: boolean) => void
}

export function ObserveDialog({
  profileId,
  profileName,
  topic,
  open,
  onOpenChange,
}: Props) {
  const [startMode, setStartMode] = useState<StartMode>('latest')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t } = useI18n()

  const addSession = useSessionStore((s) => s.addSession)

  const handleStart = async () => {
    setLoading(true)
    setError(null)
    try {
      const sessionId = await StartObserver(profileId, topic, startMode)

      addSession({
        id: sessionId,
        profileId,
        profileName,
        topic,
        startPosition: startMode,
        mode: 'observer',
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
            <Radio className="h-4 w-4 text-primary" />
            {t('Observe Topic')}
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

          <div className="space-y-2">
            <Label className="text-xs">{t('Start From')}</Label>
            <div className="flex flex-col gap-2">
              {(
                [
                  { value: 'latest', label: 'Latest', desc: 'From now (new messages only)' },
                  { value: 'earliest', label: 'From beginning', desc: 'Read all available messages' },
                ] as const
              ).map(({ value: opt, label, desc }) => (
                <label key={opt} className="flex items-start gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    value={opt}
                    checked={startMode === opt}
                    onChange={() => setStartMode(opt)}
                    className="accent-primary mt-0.5"
                  />
                  <div>
                    <span className="text-sm">{t(label)}</span>
                    <p className="text-xs text-muted-foreground">{t(desc)}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('Cancel')}
          </Button>
          <Button onClick={handleStart} disabled={loading}>
            {loading && <Loader2 className="animate-spin" />}
            {t('Start Observing')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
