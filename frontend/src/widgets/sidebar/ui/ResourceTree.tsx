import { useCallback, useEffect, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, Database, FolderOpen, Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'

import { cn } from '@/shared/lib/utils'
import { useI18n } from '@/shared/lib/i18n'
import { IconButton } from '@/shared/ui/icon-button'
import { ListNamespaces, ListTenants, type broker as brokerModel } from '@shared/api'

interface Props {
  profileId: string
  selectedTenant: string | null
  selectedNamespace: string | null
  onNamespaceSelect: (tenant: string, namespace: string) => void
  onCollapse: () => void
}

export function ResourceTree({
  profileId,
  selectedTenant,
  selectedNamespace,
  onNamespaceSelect,
  onCollapse,
}: Props) {
  const { t } = useI18n()
  const [tenants, setTenants] = useState<string[]>([])
  const [loadingTenants, setLoadingTenants] = useState(false)
  const [namespacesByTenant, setNamespacesByTenant] = useState<Record<string, brokerModel.Namespace[]>>({})
  const [loadingNamespaces, setLoadingNamespaces] = useState<Record<string, boolean>>({})
  const [expandedTenants, setExpandedTenants] = useState<Set<string>>(new Set())

  const loadTenants = useCallback(async () => {
    setLoadingTenants(true)
    try {
      const result = await ListTenants(profileId)
      setTenants(result ?? [])
    } catch (err) {
      setTenants([])
      toast.error('Failed to load namespaces', { description: String(err) })
    } finally {
      setLoadingTenants(false)
    }
  }, [profileId])

  const loadNamespaces = useCallback(async (tenant: string) => {
    setLoadingNamespaces((prev) => ({ ...prev, [tenant]: true }))
    try {
      const result = await ListNamespaces(profileId, tenant)
      setNamespacesByTenant((prev) => ({ ...prev, [tenant]: (result ?? []) as unknown as brokerModel.Namespace[] }))
    } catch (err) {
      toast.error('Failed to load namespaces', { description: String(err) })
    } finally {
      setLoadingNamespaces((prev) => ({ ...prev, [tenant]: false }))
    }
  }, [profileId])

  useEffect(() => {
    setTenants([])
    setNamespacesByTenant({})
    setExpandedTenants(new Set())
    void loadTenants()
  }, [loadTenants])

  const toggleTenant = async (tenant: string) => {
    const willExpand = !expandedTenants.has(tenant)
    setExpandedTenants((prev) => {
      const next = new Set(prev)
      if (willExpand) next.add(tenant)
      else next.delete(tenant)
      return next
    })
    if (willExpand && !namespacesByTenant[tenant] && !loadingNamespaces[tenant]) {
      await loadNamespaces(tenant)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">Pulsar</span>
        <div className="flex items-center gap-0.5">
          <IconButton
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={onCollapse}
            tooltip={t('Collapse sidebar')}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </IconButton>
          <IconButton
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={() => void loadTenants()}
            disabled={loadingTenants}
            tooltip={t('Refresh namespaces')}
          >
            {loadingTenants ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
          </IconButton>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        {loadingTenants ? (
          <div className="flex items-center justify-center py-8 text-xs text-muted-foreground">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading namespaces...
          </div>
        ) : tenants.length === 0 ? (
          <p className="px-2 py-4 text-center text-xs text-muted-foreground">No namespaces found.</p>
        ) : (
          <div className="space-y-1">
            {tenants.map((tenant) => {
              const tenantExpanded = expandedTenants.has(tenant)
              const namespaces = namespacesByTenant[tenant] ?? []
              const tenantSelected = selectedTenant === tenant

              return (
                <div key={tenant}>
                  <button
                    className={cn(
                      'flex w-full items-center gap-1 rounded px-1.5 py-1 text-left text-xs hover:bg-accent/40',
                      tenantSelected && 'bg-accent/30',
                    )}
                    onClick={() => void toggleTenant(tenant)}
                  >
                    {tenantExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    <Database className="h-3 w-3 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-medium">{tenant}</span>
                    {loadingNamespaces[tenant] && <Loader2 className="h-3 w-3 animate-spin" />}
                  </button>

                  {tenantExpanded && (
                    <div className="ml-4 space-y-1">
                      {namespaces.map((ns) => {
                        const nsSelected = selectedTenant === tenant && selectedNamespace === ns.name
                        return (
                          <button
                            key={ns.fullName}
                            className={cn(
                              'flex w-full items-center gap-1 rounded px-1.5 py-1 text-left text-xs hover:bg-accent/40',
                              nsSelected && 'bg-accent/40 text-foreground',
                            )}
                            onClick={() => onNamespaceSelect(tenant, ns.name)}
                          >
                            <FolderOpen className="h-3 w-3 text-muted-foreground" />
                            <span className="min-w-0 flex-1 truncate">{ns.name}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
