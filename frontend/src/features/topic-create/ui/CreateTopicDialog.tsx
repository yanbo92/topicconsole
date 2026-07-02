import { useState } from 'react'
import { Loader2, Plus } from 'lucide-react'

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
import { Checkbox } from '@/shared/ui/checkbox'
import { useI18n } from '@/shared/lib/i18n'
import { CreateTopic } from '@shared/api'

interface Props {
  profileId: string
  profileName: string
  tenant: string | null
  namespace: string | null
  open: boolean
  onOpenChange: (v: boolean) => void
  onCreated: () => void
}

export function CreateTopicDialog({
  profileId,
  profileName,
  tenant,
  namespace,
  open,
  onOpenChange,
  onCreated,
}: Props) {
  const { t } = useI18n()
  const [name, setName] = useState('')
  const [partitioned, setPartitioned] = useState(false)
  const [partitionCount, setPartitionCount] = useState('3')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const parsedPartitionCount = Number.parseInt(partitionCount, 10)
  const validPartitionCount = !partitioned || (Number.isInteger(parsedPartitionCount) && parsedPartitionCount > 1)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = name.trim()
    if (!trimmed || !tenant || !namespace || !validPartitionCount) return
    setLoading(true)
    setError(null)
    try {
      await CreateTopic(profileId, tenant, namespace, {
        name: trimmed,
        partitions: partitioned ? parsedPartitionCount : 1,
        replicationFactor: 1,
      })
      setName('')
      setPartitioned(false)
      setPartitionCount('3')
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
      setPartitioned(false)
      setPartitionCount('3')
      setError(null)
    }
    onOpenChange(v)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-primary" />
            {t('Create Topic')}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>
              <span className="font-medium text-foreground/80">{profileName}</span>
              {' / '}
              <span className="font-mono break-all">
                {tenant && namespace ? `${tenant}/${namespace}` : t('No namespace selected')}
              </span>
            </p>
          </div>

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

          <div className="space-y-2 rounded-md border px-3 py-2">
            <label className="flex cursor-pointer select-none items-center gap-2 text-sm">
              <Checkbox
                checked={partitioned}
                onCheckedChange={(checked) => setPartitioned(checked === true)}
              />
              <span>{t('Partitioned topic')}</span>
            </label>

            {partitioned && (
              <div className="space-y-1.5 pl-6">
                <Label htmlFor="topic-partitions">{t('Partition count')}</Label>
                <Input
                  id="topic-partitions"
                  type="number"
                  min={2}
                  step={1}
                  value={partitionCount}
                  onChange={(e) => setPartitionCount(e.target.value)}
                  className="max-w-32"
                />
                {!validPartitionCount && (
                  <p className="text-xs text-destructive">{t('Partition count must be greater than 1.')}</p>
                )}
              </div>
            )}
          </div>

          {tenant && namespace && (
            <p className="text-xs text-muted-foreground">
              {t('Selected namespace')}: <span className="font-mono">{tenant}/{namespace}</span>
            </p>
          )}
          <p className="rounded-md bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            {tenant && namespace
              ? t(partitioned
                ? 'Creates a partitioned persistent topic in the selected namespace.'
                : 'Creates a non-partitioned persistent topic in the selected namespace.')
              : t('Select a namespace in the main tree before creating a topic.')}
          </p>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              {t('Cancel')}
            </Button>
            <Button type="submit" disabled={loading || !name.trim() || !tenant || !namespace || !validPartitionCount}>
              {loading && <Loader2 className="animate-spin" />}
              {t('Create')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
