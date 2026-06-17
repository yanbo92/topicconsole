import { useState } from 'react'
import { Loader2 } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { useI18n } from '@/shared/lib/i18n'
import { CreateTopic } from '@shared/api'

interface Props {
  profileId: string
  tenant: string | null
  namespace: string | null
  open: boolean
  onOpenChange: (v: boolean) => void
  onCreated: () => void
}

export function CreateTopicDialog({ profileId, tenant, namespace, open, onOpenChange, onCreated }: Props) {
  const { t } = useI18n()
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || !tenant || !namespace) return
    setLoading(true)
    setError(null)
    try {
      await CreateTopic(profileId, tenant, namespace, {
        name: trimmed,
        partitions: 1,
        replicationFactor: 1,
      })
      setName('')
      onCreated()
      onOpenChange(false)
    } catch (err) {
      setError(String(err))
    } finally {
      setLoading(false)
    }
  }

  const handleOpenChange = (v: boolean) => {
    if (!v) {
      setName('')
      setError(null)
    }
    onOpenChange(v)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{t('Create Topic')}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="topic-name">{t('Topic Name')}</Label>
            <Input
              id="topic-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="my-topic"
              autoFocus
            />
          </div>

          {tenant && namespace && (
            <p className="text-xs text-muted-foreground">
              {t('Selected namespace')}: <span className="font-mono">{tenant}/{namespace}</span>
            </p>
          )}
          <p className="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            {tenant && namespace
              ? t('Creates a non-partitioned persistent topic in the selected namespace.')
              : t('Select a namespace in the main tree before creating a topic.')}
          </p>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="submit" disabled={loading || !name.trim() || !tenant || !namespace}>
              {loading && <Loader2 className="animate-spin" />}
              {t('Create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
