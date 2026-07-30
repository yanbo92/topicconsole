import { lazy, Suspense, useEffect, useState } from 'react'
import { Plus, Pencil, Trash2, ChevronLeft, ChevronDown, ChevronUp, Download, Upload, Loader2, RefreshCw, Wand2, FileCode2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import { IconButton } from '@/shared/ui/icon-button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card'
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

import {
  DeleteProfile,
  ExportSettings,
  ImportSettings,
  GetAppVersion,
  ReorderProfiles,
} from '@shared/api'
import { useProfileStore, type Profile } from '@entities/profile'
import { useSessionStore } from '@entities/session'
import { BrokerFormDialog } from '@features/broker-connect'
import { DiscoveryConnectorDialog } from '@features/discovery-import'
import { useI18n } from '@/shared/lib/i18n'
import { useAvroDecodeOptions } from '@/shared/lib/useAvroDecodeOptions'
import { useReadOnlyMode } from '@/shared/lib/useReadOnlyMode'
import { useMultiLineTabs } from '@/shared/lib/useMultiLineTabs'
import { useSystemResourcesVisibility } from '@/shared/lib/useSystemResourcesVisibility'
import { useJsonValueOnlyExport } from '@/shared/lib/useJsonValueOnlyExport'
import {
  MAX_STREAM_BUFFER_LIMIT,
  MIN_STREAM_BUFFER_LIMIT,
  normalizeStreamBufferLimit,
  useStreamBufferLimit,
} from '@/shared/lib/useStreamBufferLimit'
import { runSettingsExport } from '../lib/exportSettings'
import { runSettingsImport } from '../lib/importSettings'

interface Props {
  onBack: () => void
}

const ConnectorSourceDialog = lazy(() => import('@features/connector-source-editor').then((module) => ({
  default: module.ConnectorSourceDialog,
})))

const PROFILE_COLLAPSE_THRESHOLD = 3

export function SettingsPage({ onBack }: Props) {
  const { t } = useI18n()
  const { profiles, setProfiles, upsertProfile, removeProfile, loadProfiles, activeProfileId, setActiveProfileId } = useProfileStore()
  const [readOnlyMode, setReadOnlyMode] = useReadOnlyMode()
  const [multiLineTabs, setMultiLineTabs] = useMultiLineTabs()
  const [showSystemResources, setShowSystemResources] = useSystemResourcesVisibility()
  const [jsonValueOnlyExport, setJsonValueOnlyExport] = useJsonValueOnlyExport()
  const [streamBufferLimit, setStreamBufferLimit] = useStreamBufferLimit()
  const [streamBufferLimitInput, setStreamBufferLimitInput] = useState(() => String(streamBufferLimit))
  const setMessageLimit = useSessionStore((s) => s.setMessageLimit)
  const {
    options: avroDecodeOptions,
    setAllowTrailingBytes,
    setApplyTrailingFieldDefaults,
  } = useAvroDecodeOptions()

  const [addOpen, setAddOpen] = useState(false)
  const [discoveryOpen, setDiscoveryOpen] = useState(false)
  const [connectorSourcesOpen, setConnectorSourcesOpen] = useState(false)
  const [editProfile, setEditProfile] = useState<Profile | null>(null)
  const [refreshProfile, setRefreshProfile] = useState<Profile | null>(null)
  const [deleteProfile, setDeleteProfile] = useState<Profile | null>(null)
  const [showExportWarning, setShowExportWarning] = useState(false)
  const [includeSecrets, setIncludeSecrets] = useState(false)
  const [importing, setImporting] = useState(false)
  const [reorderingProfileId, setReorderingProfileId] = useState<string | null>(null)
  const [appVersion, setAppVersion] = useState('')
  const [showAllProfiles, setShowAllProfiles] = useState(false)

  const visibleProfiles = showAllProfiles ? profiles : profiles.slice(0, PROFILE_COLLAPSE_THRESHOLD)

  useEffect(() => {
    setMessageLimit(streamBufferLimit)
  }, [setMessageLimit, streamBufferLimit])

  useEffect(() => {
    setStreamBufferLimitInput(String(streamBufferLimit))
  }, [streamBufferLimit])

  const commitStreamBufferLimit = () => {
    if (streamBufferLimitInput.trim() === '') {
      setStreamBufferLimitInput(String(streamBufferLimit))
      return
    }
    const value = Number(streamBufferLimitInput)
    if (!Number.isFinite(value)) {
      setStreamBufferLimitInput(String(streamBufferLimit))
      return
    }
    const normalized = normalizeStreamBufferLimit(value)
    setStreamBufferLimit(normalized)
    setStreamBufferLimitInput(String(normalized))
  }

  useEffect(() => {
    GetAppVersion().then(setAppVersion)
  }, [])

  const handleDeleteProfile = async (current: Profile) => {
    await DeleteProfile(current.id)
    removeProfile(current.id)
    if (activeProfileId === current.id) {
      await loadProfiles()
    } else if (profiles.length === 1) {
      setActiveProfileId(null)
    }
  }

  const handleConfirmDelete = async () => {
    if (!deleteProfile) return
    try {
      await handleDeleteProfile(deleteProfile)
    } catch (err) {
      toast.error('Failed to delete config', { description: String(err) })
    }
    setDeleteProfile(null)
  }

  const doExport = async () => {
    setShowExportWarning(false)
    await runSettingsExport({
      exportSettings: () => ExportSettings(includeSecrets),
      notifySuccess: () => toast.success('Settings exported'),
      notifyFailure: (error) => toast.error('Export failed', { description: String(error) }),
    })
  }

  const handleImport = async () => {
    setImporting(true)
    try {
      await runSettingsImport({
        importSettings: ImportSettings,
        loadProfiles,
        notifySuccess: () => toast.success('Settings imported'),
        notifyFailure: (error) => toast.error('Import failed', { description: String(error) }),
      })
    } finally {
      setImporting(false)
    }
  }

  const handleMoveProfile = async (profileId: string, direction: -1 | 1) => {
    const from = profiles.findIndex((profile) => profile.id === profileId)
    const to = from + direction
    if (from === -1 || to < 0 || to >= profiles.length) return

    const previous = profiles
    const next = [...profiles]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    setProfiles(next)
    setReorderingProfileId(profileId)
    try {
      await ReorderProfiles(next.map((profile) => profile.id))
    } catch (err) {
      setProfiles(previous)
      toast.error(t('Failed to reorder configs'), { description: String(err) })
    } finally {
      setReorderingProfileId(null)
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <IconButton variant="ghost" size="icon" className="h-7 w-7" onClick={onBack} tooltip="Back">
          <ChevronLeft className="h-4 w-4" />
        </IconButton>
        <h1 className="text-sm font-semibold flex-1">{t('Settings')}</h1>
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={handleImport} disabled={importing}>
          {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          {t('Import Settings')}
        </Button>
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1" onClick={() => setShowExportWarning(true)}>
          <Download className="h-3.5 w-3.5" />
          {t('Export Settings')}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{t('Stream Memory Limit')}</CardTitle>
            <CardDescription className="text-xs">
              {t('Limit memory used by messages kept per stream and pre-fetched by new stream sessions.')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <label className="flex items-center justify-between gap-3 rounded-md border border-border p-3">
              <span className="space-y-1">
                <span className="block text-sm font-medium">{t('Messages per stream')}</span>
                <span className="block text-xs text-muted-foreground">
                  {t('Changing it immediately trims displayed messages to reduce memory use; it applies to the Pulsar receiver queue after sessions restart.')}
                </span>
              </span>
              <input
                type="number"
                min={MIN_STREAM_BUFFER_LIMIT}
                max={MAX_STREAM_BUFFER_LIMIT}
                step={100}
                value={streamBufferLimitInput}
                onChange={(event) => setStreamBufferLimitInput(event.target.value)}
                onBlur={commitStreamBufferLimit}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') event.currentTarget.blur()
                }}
                className="h-8 w-24 rounded-md border border-input bg-background px-2 text-right text-sm"
                aria-label={t('Messages per stream')}
              />
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm">{t('Configs')}</CardTitle>
                <CardDescription className="text-xs">
                  {t('Saved Pulsar connections. Add one to browse topics and observe messages.')}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Button size="sm" onClick={() => setAddOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  {t('Add Config')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setDiscoveryOpen(true)}>
                  <Wand2 className="h-3.5 w-3.5" />
                  {t('Environment Import')}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-1">
            {profiles.length === 0 ? (
              <p className="text-xs text-muted-foreground">{t('No configs yet.')}</p>
            ) : (
              visibleProfiles.map((profile, index) => (
                <div
                  key={profile.id}
                  className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-accent/50"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{profile.name}</p>
                    <p className="text-xs text-muted-foreground truncate">
                      {profile.pulsar?.serviceURL}
                    </p>
                  </div>
                  <div className="flex gap-1 shrink-0">
                    <IconButton
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => void handleMoveProfile(profile.id, -1)}
                      disabled={index === 0 || reorderingProfileId !== null}
                      tooltip={t('Move config up')}
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => void handleMoveProfile(profile.id, 1)}
                      disabled={index === profiles.length - 1 || reorderingProfileId !== null}
                      tooltip={t('Move config down')}
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                    </IconButton>
                    <IconButton
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => setEditProfile(profile)}
                      tooltip={t('Edit config')}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </IconButton>
                    {profile.discovery && (
                      <IconButton
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setRefreshProfile(profile)}
                        tooltip={t('Environment Update')}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                      </IconButton>
                    )}
                    <IconButton
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-destructive hover:text-destructive"
                      onClick={() => setDeleteProfile(profile)}
                      tooltip={t('Delete config')}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </IconButton>
                  </div>
                </div>
              ))
            )}
            {profiles.length > PROFILE_COLLAPSE_THRESHOLD && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full text-xs"
                aria-expanded={showAllProfiles}
                onClick={() => setShowAllProfiles((current) => !current)}
              >
                {showAllProfiles ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                {t(showAllProfiles ? 'Show fewer configs' : 'Show all configs')}
              </Button>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <CardTitle className="text-sm">{t('Discovery Connectors')}</CardTitle>
                <CardDescription className="text-xs">
                  {t('Manage the local HCL definitions used by discovery connectors.')}
                </CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setConnectorSourcesOpen(true)}>
                <FileCode2 className="h-3.5 w-3.5" />
                {t('Edit Definitions')}
              </Button>
            </div>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{t('Feature Display')}</CardTitle>
            <CardDescription className="text-xs">
              {t('Control which actions are visible in the workspace.')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <label className="flex cursor-pointer select-none items-start gap-3 rounded-md border border-border p-3">
              <Checkbox
                checked={readOnlyMode}
                onCheckedChange={(v: boolean | 'indeterminate') => setReadOnlyMode(v === true)}
                className="mt-0.5"
              />
              <span className="space-y-1">
                <span className="block text-sm font-medium">{t('Read-only mode')}</span>
                <span className="block text-xs text-muted-foreground">
                  {t('Hide topic creation, deletion, producing, consuming, and acknowledgement actions by default.')}
                </span>
              </span>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{t('Tab Bar')}</CardTitle>
            <CardDescription className="text-xs">
              {t('Control how workspace tabs are laid out.')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <label className="flex cursor-pointer select-none items-start gap-3 rounded-md border border-border p-3">
              <Checkbox
                checked={multiLineTabs}
                onCheckedChange={(v: boolean | 'indeterminate') => setMultiLineTabs(v === true)}
                className="mt-0.5"
              />
              <span className="space-y-1">
                <span className="block text-sm font-medium">{t('Multi-line tab bar')}</span>
                <span className="block text-xs text-muted-foreground">
                  {t('Wrap tabs onto multiple rows instead of scrolling horizontally, like Notepad++.')}
                </span>
              </span>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{t('Avro Decoding')}</CardTitle>
            <CardDescription className="text-xs">
              {t('Control compatibility behavior when local Avro schemas decode message values.')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <label className="flex cursor-pointer select-none items-start gap-3 rounded-md border border-border p-3">
              <Checkbox
                checked={avroDecodeOptions.allowTrailingBytes}
                onCheckedChange={(v: boolean | 'indeterminate') => setAllowTrailingBytes(v === true)}
                className="mt-0.5"
              />
              <span className="space-y-1">
                <span className="block text-sm font-medium">{t('Allow trailing bytes in Avro payloads')}</span>
                <span className="block text-xs text-muted-foreground">
                  {t('Decode the Avro value even when extra bytes remain after the first record.')}
                </span>
              </span>
            </label>
            <label className="flex cursor-pointer select-none items-start gap-3 rounded-md border border-border p-3">
              <Checkbox
                checked={avroDecodeOptions.applyTrailingFieldDefaults}
                onCheckedChange={(v: boolean | 'indeterminate') => setApplyTrailingFieldDefaults(v === true)}
                className="mt-0.5"
              />
              <span className="space-y-1">
                <span className="block text-sm font-medium">{t('Apply defaults for missing trailing Avro fields')}</span>
                <span className="block text-xs text-muted-foreground">
                  {t('When older payloads omit trailing fields that have defaults, fill those defaults during display.')}
                </span>
              </span>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{t('Message Export')}</CardTitle>
            <CardDescription className="text-xs">
              {t('Control how buffered messages are written to files.')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <label className="flex cursor-pointer select-none items-start gap-3 rounded-md border border-border p-3">
              <Checkbox
                checked={jsonValueOnlyExport}
                onCheckedChange={(v: boolean | 'indeterminate') => setJsonValueOnlyExport(v === true)}
                className="mt-0.5"
              />
              <span className="space-y-1">
                <span className="block text-sm font-medium">{t('Export valid JSON values without message metadata')}</span>
                <span className="block text-xs text-muted-foreground">
                  {t('Write only the value when it is valid JSON. Non-JSON values keep the complete message envelope.')}
                </span>
              </span>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{t('Resource Display')}</CardTitle>
            <CardDescription className="text-xs">
              {t('Control which Pulsar resources are shown in the sidebar and topic lists.')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <label className="flex cursor-pointer select-none items-start gap-3 rounded-md border border-border p-3">
              <Checkbox
                checked={showSystemResources}
                onCheckedChange={(v: boolean | 'indeterminate') => setShowSystemResources(v === true)}
                className="mt-0.5"
              />
              <span className="space-y-1">
                <span className="block text-sm font-medium">{t('Show Pulsar system resources')}</span>
                <span className="block text-xs text-muted-foreground">
                  {t('Includes system namespaces and internal topics. Hidden by default.')}
                </span>
              </span>
            </label>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">{t('About')}</CardTitle>
            <CardDescription className="text-xs">
              {t('Version')} {appVersion || '...'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-xs text-muted-foreground">
              @yanbo92
            </p>
          </CardContent>
        </Card>
      </div>

      <BrokerFormDialog
        open={addOpen}
        onOpenChange={setAddOpen}
      />

      <DiscoveryConnectorDialog
        open={discoveryOpen}
        onOpenChange={setDiscoveryOpen}
        onSaved={(profile) => upsertProfile(profile)}
      />

      {connectorSourcesOpen && (
        <Suspense fallback={null}>
          <ConnectorSourceDialog
            open
            onOpenChange={setConnectorSourcesOpen}
          />
        </Suspense>
      )}

      <DiscoveryConnectorDialog
        open={Boolean(refreshProfile)}
        profile={refreshProfile}
        onOpenChange={(v) => !v && setRefreshProfile(null)}
        onSaved={(profile) => {
          upsertProfile(profile)
          setRefreshProfile(null)
        }}
      />

      <BrokerFormDialog
        profile={editProfile ?? undefined}
        open={Boolean(editProfile)}
        onOpenChange={(v) => !v && setEditProfile(null)}
      />

      <AlertDialog open={showExportWarning} onOpenChange={(v) => { setShowExportWarning(v); if (!v) setIncludeSecrets(false) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Export Settings')}</AlertDialogTitle>
            <AlertDialogDescription>
              {includeSecrets
                ? t('The exported file will contain your config tokens and passwords in plaintext. Store it securely and do not share it.')
                : t('Tokens and passwords will not be included. Safe to share with your team.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <label className="flex items-center gap-2 px-6 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeSecrets}
              onChange={(e) => setIncludeSecrets(e.target.checked)}
              className="h-4 w-4 rounded border-border accent-primary"
            />
            <span className="text-sm">{t('Include tokens and passwords')}</span>
          </label>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={doExport}>{t('Export')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(deleteProfile)} onOpenChange={(v) => !v && setDeleteProfile(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Delete Config')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('Delete config')} "{deleteProfile?.name}"? {t('This action cannot be undone.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleConfirmDelete}
            >
              {t('Delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
