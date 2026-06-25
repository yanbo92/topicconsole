import { useCallback, useState } from 'react'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Database, FolderOpen, Loader2, Plus, RefreshCw, Server, X } from 'lucide-react'
import { toast } from 'sonner'

import { cn } from '@/shared/lib/utils'
import { useI18n } from '@/shared/lib/i18n'
import { useSystemResourcesVisibility } from '@/shared/lib/useSystemResourcesVisibility'
import { IconButton } from '@/shared/ui/icon-button'
import { AddCustomTenant, ListNamespaces, ListTenants, RemoveCustomTenant, type broker as brokerModel } from '@shared/api'
import { useProfileStore } from '@entities/profile'
import { isPulsarSystemNamespace, isPulsarSystemTenant } from '@entities/topic'

interface Props {
  selectedProfileId: string | null
  selectedTenant: string | null
  selectedNamespace: string | null
  onNamespaceSelect: (profileId: string, tenant: string, namespace: string) => void
  onCollapse: () => void
}

const keyFor = (profileId: string, value: string) => `${profileId}\u0000${value}`

export function ResourceTree({
  selectedProfileId,
  selectedTenant,
  selectedNamespace,
  onNamespaceSelect,
  onCollapse,
}: Props) {
  const { t } = useI18n()
  const profiles = useProfileStore((s) => s.profiles)
  const [tenantsByProfile, setTenantsByProfile] = useState<Record<string, string[]>>({})
  const [loadingTenants, setLoadingTenants] = useState<Record<string, boolean>>({})
  const [namespacesByTenant, setNamespacesByTenant] = useState<Record<string, brokerModel.Namespace[]>>({})
  const [loadingNamespaces, setLoadingNamespaces] = useState<Record<string, boolean>>({})
  const [expandedProfiles, setExpandedProfiles] = useState<Set<string>>(new Set())
  const [expandedTenants, setExpandedTenants] = useState<Set<string>>(new Set())
  const [addingTenantFor, setAddingTenantFor] = useState<string | null>(null)
  const [tenantInput, setTenantInput] = useState('')
  const [showSystemResources] = useSystemResourcesVisibility()

  const loadTenants = useCallback(async (profileId: string, force?: boolean) => {
    if (!force && tenantsByProfile[profileId]) return
    setLoadingTenants((prev) => ({ ...prev, [profileId]: true }))
    try {
      const result = await ListTenants(profileId)
      setTenantsByProfile((prev) => ({ ...prev, [profileId]: result ?? [] }))
    } catch (err) {
      setTenantsByProfile((prev) => ({ ...prev, [profileId]: [] }))
      toast.error('Failed to load tenants', { description: String(err) })
    } finally {
      setLoadingTenants((prev) => ({ ...prev, [profileId]: false }))
    }
  }, [tenantsByProfile])

  const loadNamespaces = useCallback(async (profileId: string, tenant: string) => {
    const key = keyFor(profileId, tenant)
    setLoadingNamespaces((prev) => ({ ...prev, [key]: true }))
    try {
      const result = await ListNamespaces(profileId, tenant)
      setNamespacesByTenant((prev) => ({ ...prev, [key]: (result ?? []) as unknown as brokerModel.Namespace[] }))
    } catch (err) {
      toast.error('Failed to load namespaces', { description: String(err) })
    } finally {
      setLoadingNamespaces((prev) => ({ ...prev, [key]: false }))
    }
  }, [])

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
    // Verify the tenant exists and is browseable before saving, so the tree
    // only ever lists tenants the user can actually open.
    try {
      await ListNamespaces(profileId, tenant)
    } catch (err) {
      toast.error(t('Tenant not verified'), { description: String(err) })
      return // keep the input open so the user can correct it
    }
    setAddingTenantFor(null)
    setTenantInput('')
    try {
      await AddCustomTenant(profileId, tenant)
      await loadTenants(profileId, true)
    } catch (err) {
      toast.error(t('Failed to add tenant'), { description: String(err) })
    }
  }

  const handleRemoveTenant = async (profileId: string, tenant: string) => {
    try {
      await RemoveCustomTenant(profileId, tenant)
      await loadTenants(profileId, true)
    } catch (err) {
      toast.error(t('Failed to remove tenant'), { description: String(err) })
    }
  }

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

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
        <div className="space-y-1">
          {profiles.map((profile) => {
            const profileExpanded = expandedProfiles.has(profile.id)
            const profileSelected = profile.id === selectedProfileId
            const tenants = (tenantsByProfile[profile.id] ?? []).filter((tenant) => (
              showSystemResources || !isPulsarSystemTenant(tenant)
            ))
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
                      tenants.map((tenant) => {
                        const tenantKey = keyFor(profile.id, tenant)
                        const tenantExpanded = expandedTenants.has(tenantKey)
                        const namespaces = (namespacesByTenant[tenantKey] ?? []).filter((ns) => (
                          showSystemResources || !isPulsarSystemNamespace(tenant, ns.name)
                        ))
                        const tenantSelected =
                          profile.id === selectedProfileId && selectedTenant === tenant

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
                              {profile.customTenants?.includes(tenant) && (
                                <button
                                  className="rounded p-0.5 text-muted-foreground hover:bg-accent/60"
                                  onClick={() => void handleRemoveTenant(profile.id, tenant)}
                                  aria-label={t('Remove tenant')}
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              )}
                            </div>

                            {tenantExpanded && (
                              <div className="ml-4 space-y-1">
                                {namespaces.map((ns) => {
                                  const nsSelected =
                                    profile.id === selectedProfileId &&
                                    selectedTenant === tenant &&
                                    selectedNamespace === ns.name
                                  return (
                                    <button
                                      key={ns.fullName}
                                      className={cn(
                                        'flex w-full items-center gap-1 rounded px-1.5 py-1 text-left text-xs hover:bg-accent/40',
                                        nsSelected && 'bg-accent/40 text-foreground',
                                      )}
                                      onClick={() => void selectNamespace(profile.id, tenant, ns.name)}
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
                      })
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
