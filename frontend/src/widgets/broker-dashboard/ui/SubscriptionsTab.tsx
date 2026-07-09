import { useCallback, useEffect, useState } from 'react'
import { Eraser, Loader2, RefreshCw, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import { useI18n } from '@/shared/lib/i18n'
import { useReadOnlyMode } from '@/shared/lib/useReadOnlyMode'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog'
import { IconButton } from '@/shared/ui/icon-button'
import { Input } from '@/shared/ui/input'
import { ClearSubscriptionBacklog, DeleteSubscription, ListSubscriptions, type pulsarmeta } from '@shared/api'

interface Props {
  profileId: string
  tenant: string | null
  namespace: string | null
}

type PendingAction = {
  kind: 'clear' | 'delete'
  subscription: pulsarmeta.Subscription
}

export function SubscriptionsTab({ profileId, tenant, namespace }: Props) {
  const { t } = useI18n()
  const [readOnlyMode] = useReadOnlyMode()
  const [subscriptions, setSubscriptions] = useState<pulsarmeta.Subscription[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const [actingKey, setActingKey] = useState<string | null>(null)
  const showMutationActions = !readOnlyMode

  const load = useCallback(async () => {
    if (!tenant || !namespace) {
      setSubscriptions([])
      setError(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const result = await ListSubscriptions(profileId, tenant, namespace)
      setSubscriptions(result ?? [])
    } catch (err) {
      setError(String(err))
    } finally {
      setLoading(false)
    }
  }, [namespace, profileId, tenant])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    if (readOnlyMode) setPendingAction(null)
  }, [readOnlyMode])

  const query = search.trim().toLowerCase()
  const filtered = query
    ? subscriptions.filter((s) =>
        s.name.toLowerCase().includes(query) || s.topic.toLowerCase().includes(query)
      )
    : subscriptions
  const acting = actingKey !== null

  const confirmAction = async () => {
    if (!pendingAction || !showMutationActions) return

    const { kind, subscription } = pendingAction
    const key = `${kind}:${subscription.fullTopicName}:${subscription.name}`
    setActingKey(key)
    try {
      if (kind === 'clear') {
        await ClearSubscriptionBacklog(profileId, subscription.fullTopicName, subscription.name)
        toast.success(t('Backlog cleared'))
      } else {
        await DeleteSubscription(profileId, subscription.fullTopicName, subscription.name)
        toast.success(t('Subscription deleted'))
      }
      setPendingAction(null)
      await load()
    } catch (err) {
      toast.error(t(kind === 'clear' ? 'Failed to clear backlog' : 'Failed to delete subscription'), {
        description: String(err),
      })
    } finally {
      setActingKey(null)
    }
  }

  const pendingKey = pendingAction
    ? `${pendingAction.kind}:${pendingAction.subscription.fullTopicName}:${pendingAction.subscription.name}`
    : null

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 px-3 py-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t('Search subscriptions...')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="h-7 pl-7 text-xs"
          />
        </div>
        <IconButton
          variant="ghost"
          size="icon"
          className="h-7 w-7"
          onClick={load}
          disabled={loading}
          tooltip={t('Refresh subscriptions')}
        >
          {loading ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
        </IconButton>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {error && <p className="px-2 py-2 text-sm text-destructive">{error}</p>}

        {loading && subscriptions.length === 0 && !error ? (
          <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            {t('Loading subscriptions...')}
          </div>
        ) : !tenant || !namespace ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            {t('Select a namespace to load subscriptions.')}
          </p>
        ) : !loading && subscriptions.length === 0 && !error ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            {t('No Pulsar subscriptions found.')}
          </p>
        ) : filtered.length > 0 ? (
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10 bg-background">
              <tr className="border-b border-border text-muted-foreground">
                <th className="pb-1 text-left font-normal">{t('Subscription')}</th>
                <th className="pb-1 text-left font-normal">{t('Topic')}</th>
                <th className="pb-1 text-right font-normal">{t('Backlog')}</th>
                <th className={`pb-1 text-right font-normal ${showMutationActions ? '' : 'pr-3'}`}>{t('Consumers')}</th>
                {showMutationActions && <th className="pb-1 pr-3 text-right font-normal">{t('Actions')}</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((subscription) => (
                <tr
                  key={`${subscription.topic}:${subscription.name}`}
                  className="border-b border-border/40 hover:bg-accent/30"
                >
                  <td className="py-1 font-mono text-foreground">{subscription.name}</td>
                  <td className="py-1 font-mono text-muted-foreground">{subscription.topic}</td>
                  <td className="py-1 text-right font-mono tabular-nums text-foreground">
                    {(subscription.backlog ?? 0).toLocaleString()}
                  </td>
                  <td className={`py-1 text-right font-mono tabular-nums text-muted-foreground ${showMutationActions ? '' : 'pr-3'}`}>
                    {(subscription.consumerCount ?? 0).toLocaleString()}
                  </td>
                  {showMutationActions && (
                    <td className="py-1 pr-3">
                      <div className="flex justify-end gap-1">
                        <IconButton
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={() => setPendingAction({ kind: 'clear', subscription })}
                          disabled={acting}
                          tooltip={t('Clear backlog')}
                        >
                          <Eraser className="h-3.5 w-3.5" />
                        </IconButton>
                        <IconButton
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-destructive hover:text-destructive"
                          onClick={() => setPendingAction({ kind: 'delete', subscription })}
                          disabled={acting}
                          tooltip={t('Delete subscription')}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </IconButton>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : search ? (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">
            No subscriptions match "{search}"
          </p>
        ) : null}
      </div>

      <AlertDialog
        open={showMutationActions && pendingAction !== null}
        onOpenChange={(open) => {
          if (!open && !acting) setPendingAction(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingAction?.kind === 'clear' ? t('Clear backlog') : t('Delete subscription')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.kind === 'clear'
                ? t('Clear backlog confirmation')
                : t('Delete subscription confirmation')}{' '}
              <span className="font-mono text-foreground">{pendingAction?.subscription.name}</span>
              {pendingAction ? ` ${t('on topic')} ` : null}
              <span className="font-mono text-foreground">{pendingAction?.subscription.topic}</span>
              ?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={acting}>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className={pendingAction?.kind === 'delete' ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : undefined}
              disabled={acting}
              onClick={(event) => {
                event.preventDefault()
                void confirmAction()
              }}
            >
              {acting && pendingKey === actingKey ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {pendingAction?.kind === 'clear' ? t('Clear backlog') : t('Delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
