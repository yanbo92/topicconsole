import { useEffect, useMemo, useState } from 'react'
import { Copy, Loader2, RefreshCw, Wand2 } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '@/shared/ui/button'
import { Checkbox } from '@/shared/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { useI18n } from '@/shared/lib/i18n'
import {
  ApplyDiscoveryRefresh,
  EventsOff,
  EventsOn,
  ListDiscoveryConnectors,
  RunDiscoveryConnector,
  RunDiscoveryRefresh,
  SaveDiscoveryPreview,
  type discovery,
} from '@shared/api'
import type { Profile } from '@entities/profile'

type ProgressEntry = {
  step: string
  command: string
  status: 'running' | 'done' | 'error'
  output?: string
}

type Translate = (key: string) => string

type SSHForm = {
  mode: 'password' | 'privateKey'
  password: string
  privateKeyPath: string
  passphrase: string
}

interface Props {
  open: boolean
  profile?: Profile | null
  onOpenChange: (open: boolean) => void
  onSaved: (profile: Profile) => void
}

const refreshScopes = [
  { id: 'credentials', label: 'Credentials / tokens' },
  { id: 'endpoints', label: 'Pulsar endpoints' },
  { id: 'schemas', label: 'Schema files and mappings' },
]

const connectorInputLabelKeys: Record<string, string> = {
  containerName: 'Docker Container',
  sshHost: 'SSH Host',
  sshPort: 'SSH Port',
  sshUser: 'SSH User',
}

const tokenStatusLabelKeys: Record<string, string> = {
  discovered: 'Available',
  missing: 'Missing',
}

const diffFieldLabelKeys: Record<string, string> = {
  credentials: 'Credentials',
  endpoints: 'Pulsar endpoints',
  schemas: 'Schemas',
}

const diffStateLabelKeys: Record<string, string> = {
  changed: 'Changed',
  unchanged: 'Unchanged',
  added: 'Added',
  removed: 'Removed',
}

const runStatusLabelKeys: Record<ProgressEntry['status'], string> = {
  running: 'Running',
  done: 'Done',
  error: 'Failed',
}

export function DiscoveryConnectorDialog({ open, profile, onOpenChange, onSaved }: Props) {
  const { t } = useI18n()
  const isRefresh = Boolean(profile)
  const [connectors, setConnectors] = useState<discovery.ConnectorInfo[]>([])
  const [connectorId, setConnectorId] = useState('')
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const [authMode, setAuthMode] = useState<'password' | 'privateKey'>('password')
  const [password, setPassword] = useState('')
  const [privateKeyPath, setPrivateKeyPath] = useState('')
  const [passphrase, setPassphrase] = useState('')
  const [scopes, setScopes] = useState<string[]>(['credentials', 'endpoints', 'schemas'])
  const [preview, setPreview] = useState<discovery.Preview | null>(null)
  const [refreshPreview, setRefreshPreview] = useState<discovery.RefreshPreview | null>(null)
  const [running, setRunning] = useState(false)
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState<ProgressEntry[]>([])

  useEffect(() => () => EventsOff('discovery:progress'), [])

  useEffect(() => {
    if (!open) return
    setPreview(null)
    setRefreshPreview(null)
    const ssh = initialSSH(profile)
    setPassword(ssh.password)
    setPrivateKeyPath(ssh.privateKeyPath)
    setPassphrase(ssh.passphrase)
    setAuthMode(ssh.mode)
    setScopes(['credentials', 'endpoints', 'schemas'])
    ListDiscoveryConnectors()
      .then((next) => {
        setConnectors(next)
        const preferred = profile?.discovery?.connectorId ?? next[0]?.id ?? ''
        setConnectorId(preferred)
        const selected = next.find((connector) => connector.id === preferred) ?? next[0]
        setInputs(initialInputs(selected, profile))
      })
      .catch((err) => toast.error(t('Failed to load environment connectors'), { description: String(err) }))
  }, [open, profile, t])

  const selectedConnector = useMemo(
    () => connectors.find((connector) => connector.id === connectorId),
    [connectors, connectorId],
  )
  const usesSSH = selectedConnector?.runtime === 'ssh'
  const runLogText = useMemo(
    () => progress
      .map((entry) => [
        `${entry.status} ${entry.step}`,
        `$ ${entry.command}`,
        entry.output,
      ].filter(Boolean).join('\n'))
      .join('\n\n'),
    [progress],
  )

  const updateInput = (name: string, value: string) => {
    setInputs((current) => ({ ...current, [name]: value }))
    setPreview(null)
    setRefreshPreview(null)
  }

  const handleConnectorChange = (id: string) => {
    const next = connectors.find((connector) => connector.id === id)
    setConnectorId(id)
    setInputs(initialInputs(next, profile))
    setPreview(null)
    setRefreshPreview(null)
  }

  const run = async () => {
    if (!selectedConnector) return
    setRunning(true)
    setPreview(null)
    setRefreshPreview(null)
    setProgress([])
    EventsOn('discovery:progress', (entry: ProgressEntry) => {
      setProgress((current) => {
        const index = current.findIndex((item) => item.step === entry.step)
        if (index === -1) return [...current, entry]
        const next = [...current]
        next[index] = entry
        return next
      })
    })
    try {
      const ssh = { mode: authMode, password, privateKeyPath, passphrase }
      if (isRefresh && profile) {
        const next = await RunDiscoveryRefresh({
          profileId: profile.id,
          scopes,
          inputs,
          ssh,
        } as discovery.RefreshRequest)
        setRefreshPreview(next)
      } else {
        const next = await RunDiscoveryConnector({
          connectorId: selectedConnector.id,
          inputs,
          ssh,
        } as discovery.RunConnectorRequest)
        setPreview(next)
      }
    } catch (err) {
      toast.error(isRefresh ? t('Rerun failed') : t('Run failed'), { description: translatedError(t, err) })
    } finally {
      EventsOff('discovery:progress')
      setRunning(false)
    }
  }

  const save = async () => {
    setSaving(true)
    try {
      const saved = isRefresh && refreshPreview
        ? await ApplyDiscoveryRefresh(refreshPreview.id)
        : preview
          ? await SaveDiscoveryPreview(preview.id)
          : null
      if (!saved) return
      onSaved(saved as unknown as Profile)
      toast.success(isRefresh ? t('Connection config updated') : t('Connection config imported'))
      onOpenChange(false)
    } catch (err) {
      toast.error(isRefresh ? t('Apply failed') : t('Save failed'), { description: String(err) })
    } finally {
      setSaving(false)
    }
  }

  const copyRunLog = async () => {
    try {
      await navigator.clipboard.writeText(runLogText)
      toast.success(t('Copied'))
    } catch {
      toast.error(t('Failed to copy run log'))
    }
  }

  const canSave = Boolean(preview || refreshPreview)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[94vh] max-h-[820px] max-w-2xl flex-col overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle className="flex items-center gap-2 text-base">
            {isRefresh ? <RefreshCw className="h-4 w-4" /> : <Wand2 className="h-4 w-4" />}
            {isRefresh ? t('Environment Update') : t('Environment Import')}
          </DialogTitle>
          <DialogDescription>
            {isRefresh
              ? t('Rerun the saved discovery connector and apply selected changes to this connection config.')
              : t('Run the selected discovery connector, preview the result, then save it as a connection config.')}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-x-hidden overflow-y-auto px-1 pb-1">
          <section className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t('Discovery Connector')}</Label>
              <Select value={connectorId} onValueChange={handleConnectorChange} disabled={isRefresh}>
                <SelectTrigger className="h-9">
                  <SelectValue placeholder={t('Discovery Connector')} />
                </SelectTrigger>
                <SelectContent>
                  {connectors.map((connector) => (
                    <SelectItem key={connector.id} value={connector.id}>
                      {connector.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(selectedConnector?.inputs ?? []).filter((input) => input.ask).map((input) => (
                <div key={input.name} className="space-y-1.5">
                  <Label>
                    {mappedLabel(t, connectorInputLabelKeys, input.name)}
                    {input.required && <span className="text-destructive"> *</span>}
                  </Label>
                  <Input
                    value={inputs[input.name] ?? ''}
                    placeholder={input.default}
                    onChange={(event) => updateInput(input.name, event.target.value)}
                  />
                </div>
              ))}
            </div>
          </section>

          {usesSSH && (
            <section className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t('SSH auth')}</Label>
                  <Select
                    value={authMode}
                    onValueChange={(value) => setAuthMode(value as 'password' | 'privateKey')}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="password">{t('Password')}</SelectItem>
                      <SelectItem value="privateKey">{t('Private key')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {authMode === 'password' ? (
                  <div className="space-y-1.5">
                    <Label>{t('SSH password')}</Label>
                    <Input value={password} onChange={(event) => setPassword(event.target.value)} />
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label>{t('Private key path')}</Label>
                    <Input value={privateKeyPath} onChange={(event) => setPrivateKeyPath(event.target.value)} />
                  </div>
                )}
                {authMode === 'privateKey' && (
                  <div className="space-y-1.5">
                    <Label>{t('Private key passphrase')}</Label>
                    <Input type="password" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} />
                  </div>
                )}
              </div>
            </section>
          )}

          {isRefresh && (
            <section className="space-y-2">
              <p className="text-sm font-medium">{t('Refresh scope')}</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {refreshScopes.map((scope) => (
                  <label key={scope.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-border p-2 text-xs">
                    <Checkbox
                      checked={scopes.includes(scope.id)}
                      onCheckedChange={(checked: boolean | 'indeterminate') => {
                        setScopes((current) =>
                          checked === true ? [...new Set([...current, scope.id])] : current.filter((item) => item !== scope.id),
                        )
                        setRefreshPreview(null)
                      }}
                    />
                    {t(scope.label)}
                  </label>
                ))}
              </div>
            </section>
          )}

          {progress.length > 0 && (
            <section className="space-y-1.5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">{t('Run log')}</p>
                <Button variant="ghost" size="icon" className="h-7 w-7" title={t('Copy')} aria-label={t('Copy')} onClick={() => void copyRunLog()}>
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
              <div className="h-80 max-h-[38vh] space-y-1.5 overflow-x-hidden overflow-y-auto rounded-md border border-border bg-muted/30 p-2 font-mono text-xs">
                {progress.map((entry) => (
                  <RunLogEntry key={entry.step} entry={entry} />
                ))}
              </div>
            </section>
          )}

          {(preview || refreshPreview) && (
            <section className="space-y-3 rounded-md border border-border p-3">
              {preview && <ImportPreview preview={preview} />}
              {refreshPreview && <RefreshPreviewView preview={refreshPreview} />}
            </section>
          )}
        </div>

        <DialogFooter className="shrink-0">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={running || saving}>
            {t('Cancel')}
          </Button>
          <Button variant="outline" onClick={() => void run()} disabled={running || saving || !selectedConnector}>
            {running && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isRefresh ? t('Rerun') : t('Run')}
          </Button>
          <Button onClick={() => void save()} disabled={!canSave || running || saving}>
            {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {isRefresh ? t('Apply') : t('Save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function RunLogEntry({ entry }: { entry: ProgressEntry }) {
  const { t } = useI18n()
  const color =
    entry.status === 'error'
      ? 'text-destructive'
      : entry.status === 'running'
        ? 'text-blue-500'
        : 'text-emerald-600'
  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-2">
        <span className={color}>{mappedLabel(t, runStatusLabelKeys, entry.status)}</span>
        <span className="text-muted-foreground truncate">{entry.step}</span>
      </div>
      <p className="break-all text-muted-foreground">$ {entry.command}</p>
      {entry.output && (
        <p className="break-all whitespace-pre-wrap text-muted-foreground/70">{entry.output}</p>
      )}
    </div>
  )
}

function ImportPreview({ preview }: { preview: discovery.Preview }) {
  const { t } = useI18n()
  return (
    <div className="space-y-3 text-sm">
      <div>
        <p className="font-medium">{preview.profileName}</p>
        <p className="text-xs text-muted-foreground">{preview.serviceURL}</p>
        <p className="text-xs text-muted-foreground">{preview.adminURL}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <PreviewRow
          label={t('Credentials')}
          value={preview.credentials
            .map((cred) => `${cred.name}: ${mappedLabel(t, tokenStatusLabelKeys, cred.tokenStatus)}`)
            .join(', ') || t('None')}
        />
        <PreviewRow label={t('Schemas')} value={String(preview.schemaCount)} />
      </div>
      {preview.schemaMappings.length > 0 && (
        <div className="space-y-1">
          {preview.schemaMappings.map((mapping) => (
            <p key={`${mapping.filename}:${mapping.topicPattern}`} className="truncate text-xs text-muted-foreground">
              {mapping.filename} {'->'} {mapping.topicPattern}
            </p>
          ))}
        </div>
      )}
      <Warnings warnings={preview.warnings} />
    </div>
  )
}

function RefreshPreviewView({ preview }: { preview: discovery.RefreshPreview }) {
  const { t } = useI18n()
  return (
    <div className="space-y-2 text-sm">
      {preview.diffs.map((diff) => (
        <PreviewRow
          key={diff.field}
          label={mappedLabel(t, diffFieldLabelKeys, diff.field)}
          value={mappedLabel(t, diffStateLabelKeys, diff.state)}
        />
      ))}
      <Warnings warnings={preview.warnings} />
    </div>
  )
}

function PreviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted/40 px-2 py-1.5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="truncate text-sm">{value}</p>
    </div>
  )
}

function Warnings({ warnings }: { warnings?: string[] }) {
  if (!warnings || warnings.length === 0) return null
  return (
    <div className="space-y-1">
      {warnings.map((warning) => (
        <p key={warning} className="text-xs text-amber-600">
          {warning}
        </p>
      ))}
    </div>
  )
}

function initialInputs(connector?: discovery.ConnectorInfo, profile?: Profile | null): Record<string, string> {
  const out: Record<string, string> = {}
  for (const input of connector?.inputs ?? []) {
    if (!input.ask) continue
    out[input.name] = profile?.discovery?.inputs?.[input.name] ?? input.default ?? ''
  }
  return out
}

function initialSSH(profile?: Profile | null): SSHForm {
  const saved = profile?.discovery?.ssh
  const mode = saved?.mode === 'privateKey' ? 'privateKey' : 'password'
  return {
    mode,
    password: saved?.password ?? '',
    privateKeyPath: saved?.privateKeyPath ?? '',
    passphrase: saved?.passphrase ?? '',
  }
}

function mappedLabel(t: Translate, labels: Record<string, string>, value: string) {
  const key = labels[value]
  return key ? t(key) : value
}

function translatedError(t: Translate, err: unknown) {
  const message = String(err).replace(/^Error:\s*/, '')
  return message
    .split('\n')
    .map((line) => t(line))
    .join('\n')
}
