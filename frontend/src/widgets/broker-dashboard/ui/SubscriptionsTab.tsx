import { useCallback, useEffect, useState } from 'react'
import { Loader2, RefreshCw, Search } from 'lucide-react'

import { IconButton } from '@/shared/ui/icon-button'
import { Input } from '@/shared/ui/input'
import { ListSubscriptions, type pulsarmeta } from '@shared/api'

interface Props {
  profileId: string
  brokerId: string
}

export function SubscriptionsTab({ profileId, brokerId }: Props) {
  const [subscriptions, setSubscriptions] = useState<pulsarmeta.Subscription[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await ListSubscriptions(profileId, brokerId)
      setSubscriptions(result ?? [])
    } catch (err) {
      setError(String(err))
    } finally {
      setLoading(false)
    }
  }, [profileId, brokerId])

  useEffect(() => {
    load()
  }, [load])

  const query = search.trim().toLowerCase()
  const filtered = query
    ? subscriptions.filter((s) =>
        s.name.toLowerCase().includes(query) || s.topic.toLowerCase().includes(query)
      )
    : subscriptions

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center gap-2 px-3 py-2">
        <div className="relative max-w-sm flex-1">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search subscriptions..."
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
          tooltip="Refresh subscriptions"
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
            Loading subscriptions...
          </div>
        ) : !loading && subscriptions.length === 0 && !error ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No Pulsar subscriptions found.
          </p>
        ) : filtered.length > 0 ? (
          <table className="w-full text-xs">
            <thead className="sticky top-0 z-10 bg-background">
              <tr className="border-b border-border text-muted-foreground">
                <th className="pb-1 text-left font-normal">Subscription</th>
                <th className="pb-1 text-left font-normal">Topic</th>
                <th className="pb-1 text-right font-normal">Backlog</th>
                <th className="pb-1 text-right font-normal">Consumers</th>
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
                  <td className="py-1 text-right font-mono tabular-nums text-muted-foreground">
                    {(subscription.consumerCount ?? 0).toLocaleString()}
                  </td>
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
    </div>
  )
}
