import { useCallback, useEffect, useState } from 'react'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Database, FolderOpen, Loader2, Plus, RefreshCw, Search, Server, Star, Trash2, X } from 'lucide-react'
import { toast } from 'sonner'

import { cn } from '@/shared/lib/utils'
import { useI18n } from '@/shared/lib/i18n'
import { useReadOnlyMode } from '@/shared/lib/useReadOnlyMode'
import { useSystemResourcesVisibility } from '@/shared/lib/useSystemResourcesVisibility'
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
import { AddCustomNamespace, AddCustomTenant, DeleteNamespace, DeleteTenant, ListNamespaces, ListTenants, PinTenant, RemoveCustomNamespace, RemoveCustomTenant, UnpinTenant, type broker as brokerModel } from '@shared/api'
import { useProfileStore } from '@entities/profile'
import { isPulsarSystemNamespace, isPulsarSystemTenant } from '@entities/topic'

interface Props {
  selectedProfileId: string | null
  selectedTenant: string | null
  selectedNamespace: string | null
  onNamespaceSelect: (profileId: string, tenant: string, namespace: string) => void
  onResourceDeleted: (profileId: string, tenant: string, namespace?: string) => void
  onCollapse: () => void
}

const keyFor = (profileId: string, value: string) => `${profileId}\u0000${value}`

type PendingDelete =
  | { kind: 'tenant'; profileId: string; tenant: string }
  | { kind: 'namespace'; profileId: string; tenant: string; namespace: string }

export function ResourceTree({
  selectedProfileId,
  selectedTenant,
  selectedNamespace,
  onNamespaceSelect,
  onResourceDeleted,
  onCollapse,
}: Props) {
  const { t } = useI18n()
  const profiles = useProfileStore((s) => s.profiles)
  const loadProfiles = useProfileStore((s) => s.loadProfiles)
  const [readOnlyMode] = useReadOnlyMode()
  const [tenantsByProfile, setTenantsByProfile] = useState<Record<string, string[]>>({})
  const [loadingTenants, setLoadingTenants] = useState<Record<string, boolean>>({})
  const [namespacesByTenant, setNamespacesByTenant] = useState<Record<string, brokerModel.Namespace[]>>({})
  const [loadingNamespaces, setLoadingNamespaces] = useState<Record<string, boolean>>({})
  const [expandedProfiles, setExpandedProfiles] = useState<Set<string>>(new Set())
  const [expandedTenants, setExpandedTenants] = useState<Set<string>>(new Set())
  const [addingTenantFor, setAddingTenantFor] = useState<string | null>(null)
  const [tenantInput, setTenantInput] = useState('')
  const [addingNamespaceFor, setAddingNamespaceFor] = useState<string | null>(null)
  const [namespaceInput, setNamespaceInput] = useState('')
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [tenantSearch, setTenantSearch] = useState('')
  const [showSystemResources] = useSystemResourcesVisibility()

  const searchQuery = tenantSearch.trim().toLocaleLowerCase()
  const isSearching = searchQuery.length > 0
  const matchesSearch = (value: string) => value.toLocaleLowerCase().includes(searchQuery)

  const loadTenants = useCallback(async (profileId: string, force?: boolean) => {
    if (!force && tenantsByProfile[profileId]) return
    setLoadingTenants((prev) => ({ ...prev, [profileId]: true }))
    try {
      const result = await ListTenants(profileId)
      setTenantsByProfile((prev) => ({ ...prev, [profileId]: result.tenants ?? [] }))
      if (result.warning) {
        toast.warning(t('Pulsar Admin could not list tenants'), {
          description: `${result.warning} ${t('You can add a tenant manually with the + button.')}`,
        })
      }
    } catch (err) {
      setTenantsByProfile((prev) => ({ ...prev, [profileId]: [] }))
      toast.error(t('Failed to load tenants'), {
        description: `${String(err)} ${t('You can add a tenant manually with the + button.')}`,
      })
    } finally {
      setLoadingTenants((prev) => ({ ...prev, [profileId]: false }))
    }
  }, [t, tenantsByProfile])

  useEffect(() => {
    if (!isSearching) return
    profiles.forEach((profile) => {
      if (tenantsByProfile[profile.id] === undefined && !loadingTenants[profile.id]) {
        void loadTenants(profile.id)
      }
    })
  }, [isSearching, loadTenants, loadingTenants, profiles, tenantsByProfile])

  const visibleProfiles = profiles.flatMap((profile) => {
    const tenants = (tenantsByProfile[profile.id] ?? [])
      .filter((tenant) => showSystemResources || !isPulsarSystemTenant(tenant))
      .filter((tenant) => !isSearching || matchesSearch(tenant))
      .map((tenant) => {
        const tenantKey = keyFor(profile.id, tenant)
        const namespaces = (namespacesByTenant[tenantKey] ?? []).filter((ns) => (
          showSystemResources || !isPulsarSystemNamespace(tenant, ns.name)
        ))
        return { tenant, namespaces }
      })

    if (isSearching && tenants.length === 0) return []
    return [{ profile, tenants }]
  })

  const tenantSearchLoading = isSearching && profiles.some((profile) => (
    tenantsByProfile[profile.id] === undefined || loadingTenants[profile.id]
  ))

  const loadNamespaces = useCallback(async (profileId: string, tenant: string) => {
    const key = keyFor(profileId, tenant)
    setLoadingNamespaces((prev) => ({ ...prev, [key]: true }))
    try {
      const result = await ListNamespaces(profileId, tenant)
      setNamespacesByTenant((prev) => ({ ...prev, [key]: (result.namespaces ?? []) as unknown as brokerModel.Namespace[] }))
      if (result.warning) {
        toast.warning(t('Pulsar Admin could not list namespaces'), {
          description: `${result.warning} ${t('You can add a namespace manually with the + button.')}`,
        })
      }
    } catch (err) {
      setNamespacesByTenant((prev) => ({ ...prev, [key]: [] }))
      toast.error(t('Failed to load namespaces'), {
        description: `${String(err)} ${t('You can add a namespace manually with the + button.')}`,
      })
    } finally {
      setLoadingNamespaces((prev) => ({ ...prev, [key]: false }))
    }
  }, [t])

  const toggleProfile = async (profileId: string) => {
    const profileExpanded = expandedProfiles.has(profileId)
    setExpandedProfiles((prev) => {
      const next = new Set(prev)
      if (profileExpanded) next.delete(profileId)
      else next.add(profileId)
      return next
    })
    if (!profileExpanded) {
      await loadTenants(profileId)
    }
  }

  const toggleTenant = async (profileId: string, tenant: string) => {
    const key = keyFor(profileId, tenant)
    const willExpand = !expandedTenants.has(key)
    setExpandedTenants((prev) => {
      const next = new Set(prev)
      if (willExpand) next.add(key)
      else next.delete(key)
      return next
    })
    if (willExpand && !namespacesByTenant[key] && !loadingNamespaces[key]) {
      await loadNamespaces(profileId, tenant)
    }
  }

  const selectNamespace = async (profileId: string, tenant: string, namespace: string) => {
    onNamespaceSelect(profileId, tenant, namespace)
  }

  const handleAddTenant = async (profileId: string) => {
    // window.prompt is unreliable in WKWebView/WebView2, so show an inline
    // input instead.
    setTenantInput('')
    setAddingTenantFor(profileId)
    if (!expandedProfiles.has(profileId)) {
      setExpandedProfiles((prev) => {
        const next = new Set(prev)
        next.add(profileId)
        return next
      })
      await loadTenants(profileId)
    }
  }

  const submitTenant = async (profileId: string) => {
    const tenant = tenantInput.trim()
    if (!tenant) {
      setAddingTenantFor(null)
      setTenantInput('')
      return
    }
    setAddingTenantFor(null)
    setTenantInput('')
    try {
      await AddCustomTenant(profileId, tenant)
      await loadProfiles()
      await loadTenants(profileId, true)
    } catch (err) {
      toast.error(t('Failed to add tenant'), { description: String(err) })
    }
  }

  const handleRemoveTenant = async (profileId: string, tenant: string) => {
    try {
      await RemoveCustomTenant(profileId, tenant)
      await loadProfiles()
      await loadTenants(profileId, true)
    } catch (err) {
      toast.error(t('Failed to remove tenant'), { description: String(err) })
    }
  }

  const handleToggleTenantPin = async (profileId: string, tenant: string, isPinned: boolean) => {
    try {
      if (isPinned) {
        await UnpinTenant(profileId, tenant)
      } else {
        await PinTenant(profileId, tenant)
      }
      await loadProfiles()
      await loadTenants(profileId, true)
    } catch (err) {
      toast.error(t('Failed to update pin'), { description: String(err) })
    }
  }

  const handleAddNamespace = (profileId: string, tenant: string) => {
    const key = keyFor(profileId, tenant)
    setNamespaceInput('')
    setAddingNamespaceFor(key)
    setExpandedTenants((prev) => new Set(prev).add(key))
  }

  const submitNamespace = async (profileId: string, tenant: string) => {
    const namespace = namespaceInput.trim()
    if (!namespace) {
      setAddingNamespaceFor(null)
      setNamespaceInput('')
      return
    }
    try {
      await AddCustomNamespace(profileId, tenant, namespace)
      setAddingNamespaceFor(null)
      setNamespaceInput('')
      await loadProfiles()
      await loadNamespaces(profileId, tenant)
    } catch (err) {
      toast.error(t('Failed to add namespace'), { description: String(err) })
    }
  }

  const handleRemoveNamespace = async (profileId: string, tenant: string, namespace: string) => {
    try {
      await RemoveCustomNamespace(profileId, tenant, namespace)
      await loadProfiles()
      await loadNamespaces(profileId, tenant)
    } catch (err) {
      toast.error(t('Failed to remove namespace'), { description: String(err) })
    }
  }

  const confirmDelete = async () => {
    if (!pendingDelete || readOnlyMode) return
    setDeleting(true)
    try {
      if (pendingDelete.kind === 'tenant') {
        await DeleteTenant(pendingDelete.profileId, pendingDelete.tenant)
        toast.success(t('Tenant deleted'))
        onResourceDeleted(pendingDelete.profileId, pendingDelete.tenant)
        setExpandedTenants((prev) => {
          const next = new Set(prev)
          next.delete(keyFor(pendingDelete.profileId, pendingDelete.tenant))
          return next
        })
        await loadTenants(pendingDelete.profileId, true)
      } else {
        await DeleteNamespace(pendingDelete.profileId, pendingDelete.tenant, pendingDelete.namespace)
        toast.success(t('Namespace deleted'))
        onResourceDeleted(pendingDelete.profileId, pendingDelete.tenant, pendingDelete.namespace)
        await loadNamespaces(pendingDelete.profileId, pendingDelete.tenant)
      }
      setPendingDelete(null)
    } catch (err) {
      toast.error(t(pendingDelete.kind === 'tenant' ? 'Failed to delete tenant' : 'Failed to delete namespace'), {
        description: String(err),
      })
    } finally {
      setDeleting(false)
    }
  }

  const pendingName = pendingDelete?.kind === 'namespace'
    ? `${pendingDelete.tenant}/${pendingDelete.namespace}`
    : pendingDelete?.tenant

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between px-3 py-2">
        <span className="text-xs font-medium text-muted-foreground">{t('Configs')}</span>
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
        </div>
      </div>

      <div className="shrink-0 px-2 pb-2">
        <div className="relative">
          <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={tenantSearch}
            onChange={(event) => setTenantSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setTenantSearch('')
            }}
            placeholder={t('Search tenants across configs...')}
            className="h-7 pl-7 pr-7 text-xs"
          />
          {tenantSearch && (
            <button
              type="button"
              className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-accent/60"
              onClick={() => setTenantSearch('')}
              aria-label={t('Clear search')}
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <div className="space-y-1">
          {tenantSearchLoading && (
            <div className="flex items-center px-2 py-2 text-xs text-muted-foreground">
              <Loader2 className="mr-2 h-3 w-3 animate-spin" />
              {t('Loading tenants...')}
            </div>
          )}
          {isSearching && !tenantSearchLoading && visibleProfiles.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">{t('No tenants match.')}</p>
          ) : visibleProfiles.map(({ profile, tenants }) => {
            const profileExpanded = expandedProfiles.has(profile.id) || (isSearching && tenants.length > 0)
            const profileSelected = profile.id === selectedProfileId
            const profileLoading = loadingTenants[profile.id] ?? false

            return (
              <div key={profile.id}>
                <div
                  className={cn(
                    'flex w-full items-center gap-1 rounded px-1.5 py-1 text-left text-xs hover:bg-accent/40',
                    profileSelected && 'bg-accent/40 text-foreground',
                  )}
                >
                  <button
                    className="flex min-w-0 flex-1 items-center gap-1 text-left"
                    onClick={() => void toggleProfile(profile.id)}
                  >
                    {profileExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                    <Server className="h-3 w-3 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-medium">{profile.name}</span>
                  </button>
                  <button
                    className="rounded p-0.5 text-muted-foreground hover:bg-accent/60 disabled:opacity-50"
                    onClick={() => void loadTenants(profile.id, true)}
                    aria-label={t('Refresh tenants')}
                    disabled={profileLoading}
                  >
                    {profileLoading ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3 w-3" />
                    )}
                  </button>
                  <button
                    className="rounded p-0.5 text-muted-foreground hover:bg-accent/60"
                    onClick={() => void handleAddTenant(profile.id)}
                    aria-label={t('Add tenant')}
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                {profileExpanded && (
                  <div className="ml-4 space-y-1">
                    {addingTenantFor === profile.id && (
                      <form
                        onSubmit={(e) => { e.preventDefault(); void submitTenant(profile.id) }}
                        className="flex items-center gap-1 px-1.5 py-0.5"
                      >
                        <input
                          autoFocus
                          value={tenantInput}
                          onChange={(e) => setTenantInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape') {
                              setAddingTenantFor(null)
                              setTenantInput('')
                            }
                          }}
                          placeholder={t('Tenant name')}
                          className="min-w-0 flex-1 rounded border border-input bg-background px-1.5 py-1 text-xs outline-none focus:border-ring"
                        />
                        <button type="submit" aria-label={t('Confirm')} className="rounded p-0.5 text-muted-foreground hover:bg-accent/60">
                          <Check className="h-3 w-3" />
                        </button>
                        <button type="button" onClick={() => { setAddingTenantFor(null); setTenantInput('') }} aria-label={t('Cancel')} className="rounded p-0.5 text-muted-foreground hover:bg-accent/60">
                          <X className="h-3 w-3" />
                        </button>
                      </form>
                    )}
                    {profileLoading ? (
                      <div className="flex items-center py-1 pl-1 text-xs text-muted-foreground">
                        <Loader2 className="mr-2 h-3 w-3 animate-spin" />
                        {t('Loading tenants...')}
                      </div>
                    ) : tenants.length === 0 ? (
                      <p className="px-1 py-1 text-xs text-muted-foreground">{t('No tenants found.')}</p>
                    ) : (
                      tenants.map(({ tenant, namespaces }) => {
                        const tenantKey = keyFor(profile.id, tenant)
                        const tenantExpanded = expandedTenants.has(tenantKey)
                        const tenantSelected =
                          profile.id === selectedProfileId && selectedTenant === tenant
                        const isPinned = profile.pinnedTenants?.includes(tenant) ?? false

                        return (
                          <div key={tenantKey}>
                            <div className="flex items-center">
                              <button
                                className={cn(
                                  'flex min-w-0 flex-1 items-center gap-1 rounded px-1.5 py-1 text-left text-xs hover:bg-accent/40',
                                  tenantSelected && 'bg-accent/30',
                                )}
                                onClick={() => void toggleTenant(profile.id, tenant)}
                              >
                                {tenantExpanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
                                <Database className="h-3 w-3 text-muted-foreground" />
                                <span className="min-w-0 flex-1 truncate font-medium">{tenant}</span>
                                {loadingNamespaces[tenantKey] && <Loader2 className="h-3 w-3 animate-spin" />}
                              </button>
                              <button
                                className={cn(
                                  'rounded p-0.5 transition-colors',
                                  isPinned
                                    ? 'text-yellow-500 hover:text-yellow-600'
                                    : 'text-muted-foreground/30 hover:text-yellow-500',
                                )}
                                onClick={() => void handleToggleTenantPin(profile.id, tenant, isPinned)}
                                aria-label={t(isPinned ? 'Unpin tenant' : 'Pin tenant')}
                              >
                                <Star className={cn('h-3 w-3', isPinned && 'fill-current')} />
                              </button>
                              <button
                                className="rounded p-0.5 text-muted-foreground hover:bg-accent/60"
                                onClick={() => handleAddNamespace(profile.id, tenant)}
                                aria-label={t('Add namespace')}
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                              {profile.customTenants?.includes(tenant) && (
                                <button
                                  className="rounded p-0.5 text-muted-foreground hover:bg-accent/60"
                                  onClick={() => void handleRemoveTenant(profile.id, tenant)}
                                  aria-label={t('Remove tenant')}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                              {!readOnlyMode && (
                                <button
                                  className="rounded p-0.5 text-muted-foreground hover:bg-accent/60 hover:text-destructive"
                                  onClick={() => setPendingDelete({ kind: 'tenant', profileId: profile.id, tenant })}
                                  aria-label={t('Delete tenant')}
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>

                            {tenantExpanded && (
                              <div className="ml-4 space-y-1">
                                {addingNamespaceFor === tenantKey && (
                                  <form
                                    onSubmit={(e) => { e.preventDefault(); void submitNamespace(profile.id, tenant) }}
                                    className="flex items-center gap-1 px-1.5 py-0.5"
                                  >
                                    <input
                                      autoFocus
                                      value={namespaceInput}
                                      onChange={(e) => setNamespaceInput(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Escape') {
                                          setAddingNamespaceFor(null)
                                          setNamespaceInput('')
                                        }
                                      }}
                                      placeholder={t('Namespace name')}
                                      className="min-w-0 flex-1 rounded border border-input bg-background px-1.5 py-1 text-xs outline-none focus:border-ring"
                                    />
                                    <button type="submit" aria-label={t('Confirm')} className="rounded p-0.5 text-muted-foreground hover:bg-accent/60">
                                      <Check className="h-3 w-3" />
                                    </button>
                                    <button type="button" onClick={() => { setAddingNamespaceFor(null); setNamespaceInput('') }} aria-label={t('Cancel')} className="rounded p-0.5 text-muted-foreground hover:bg-accent/60">
                                      <X className="h-3 w-3" />
                                    </button>
                                  </form>
                                )}
                                {namespaces.map((ns) => {
                                  const nsSelected =
                                    profile.id === selectedProfileId &&
                                    selectedTenant === tenant &&
                                    selectedNamespace === ns.name
                                  return (
                                    <div key={ns.fullName} className="flex items-center">
                                      <button
                                        className={cn(
                                          'flex min-w-0 flex-1 items-center gap-1 rounded px-1.5 py-1 text-left text-xs hover:bg-accent/40',
                                          nsSelected && 'bg-accent/40 text-foreground',
                                        )}
                                        onClick={() => void selectNamespace(profile.id, tenant, ns.name)}
                                      >
                                        <FolderOpen className="h-3 w-3 text-muted-foreground" />
                                        <span className="min-w-0 flex-1 truncate">{ns.name}</span>
                                      </button>
                                      {profile.customNamespaces?.includes(ns.fullName) && (
                                        <button
                                          className="rounded p-0.5 text-muted-foreground hover:bg-accent/60"
                                          onClick={() => void handleRemoveNamespace(profile.id, tenant, ns.name)}
                                          aria-label={t('Remove namespace')}
                                        >
                                          <X className="h-3 w-3" />
                                        </button>
                                      )}
                                      {!readOnlyMode && (
                                        <button
                                          className="rounded p-0.5 text-muted-foreground hover:bg-accent/60 hover:text-destructive"
                                          onClick={() => setPendingDelete({ kind: 'namespace', profileId: profile.id, tenant, namespace: ns.name })}
                                          aria-label={t('Delete namespace')}
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </button>
                                      )}
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                        )
                      })
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      <AlertDialog
        open={!readOnlyMode && pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open && !deleting) setPendingDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelete?.kind === 'tenant' ? t('Delete tenant') : t('Delete namespace')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.kind === 'tenant' ? t('Delete tenant') : t('Delete namespace')}{' '}
              <span className="font-mono text-foreground break-all">{pendingName}</span>
              {t('? This cannot be undone.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault()
                void confirmDelete()
              }}
            >
              {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              {t('Delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
