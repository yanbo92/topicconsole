import { useCallback, useEffect, useRef, useState } from 'react'
import Editor, { type OnMount } from '@monaco-editor/react'
import { AlertTriangle, CheckCircle2, FileCode2, Loader2, RotateCcw, XCircle } from 'lucide-react'
import { toast } from 'sonner'

import { Badge } from '@/shared/ui/badge'
import { Button } from '@/shared/ui/button'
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
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { useI18n } from '@/shared/lib/i18n'
import {
  ListDiscoveryConnectorSources,
  ReadDiscoveryConnectorSource,
  RestoreDiscoveryConnectorSource,
  SaveDiscoveryConnectorSource,
  ValidateDiscoveryConnectorSource,
  type discovery,
} from '@shared/api'
import { monaco } from '../lib/monaco'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
}

type PendingAction =
  | { type: 'close' }
  | { type: 'select'; filename: string }
  | { type: 'restore' }

const VALIDATION_DELAY_MS = 450
const MARKER_OWNER = 'topicconsole-connector-validation'

export function ConnectorSourceDialog({ open, onOpenChange }: Props) {
  const { t } = useI18n()
  const [sources, setSources] = useState<discovery.ConnectorSourceInfo[]>([])
  const [selectedFilename, setSelectedFilename] = useState('')
  const [source, setSource] = useState('')
  const [savedSource, setSavedSource] = useState('')
  const [validation, setValidation] = useState<discovery.ConnectorValidation | null>(null)
  const [validatedRevision, setValidatedRevision] = useState(-1)
  const [loadingList, setLoadingList] = useState(false)
  const [loadingSource, setLoadingSource] = useState(false)
  const [validating, setValidating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [validationError, setValidationError] = useState('')
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null)
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null)
  const revisionRef = useRef(0)
  const validationRequestRef = useRef(0)

  const dirty = selectedFilename !== '' && source !== savedSource
  const mutating = saving || restoring
  const selectedInfo = sources.find((item) => item.filename === selectedFilename)
  const currentRevisionIsValid = validation?.valid === true && validatedRevision === revisionRef.current

  const applyMarkers = useCallback((diagnostics: discovery.ConnectorDiagnostic[]) => {
    const model = editorRef.current?.getModel()
    if (!model) return
    monaco.editor.setModelMarkers(
      model,
      MARKER_OWNER,
      diagnostics.map((diagnostic) => diagnosticToMarker(diagnostic)),
    )
  }, [])

  const validate = useCallback(async (filename: string, nextSource: string, revision: number) => {
    if (!filename) return
    const request = ++validationRequestRef.current
    setValidating(true)
    setValidationError('')
    try {
      const next = await ValidateDiscoveryConnectorSource({ filename, source: nextSource })
      if (request !== validationRequestRef.current || revision !== revisionRef.current) return
      setValidation(next)
      setValidatedRevision(revision)
      applyMarkers(next.diagnostics ?? [])
    } catch (err) {
      if (request !== validationRequestRef.current || revision !== revisionRef.current) return
      setValidation(null)
      setValidatedRevision(-1)
      setValidationError(String(err))
      applyMarkers([])
    } finally {
      if (request === validationRequestRef.current) setValidating(false)
    }
  }, [applyMarkers])

  const loadSource = useCallback(async (filename: string) => {
    const revision = ++revisionRef.current
    validationRequestRef.current += 1
    setLoadingSource(true)
    setSelectedFilename(filename)
    setSource('')
    setSavedSource('')
    setValidation(null)
    setValidatedRevision(-1)
    setValidationError('')
    applyMarkers([])
    try {
      const next = await ReadDiscoveryConnectorSource(filename)
      if (revision !== revisionRef.current) return
      setSource(next.source)
      setSavedSource(next.source)
    } catch (err) {
      toast.error(t('Failed to read connector definition file'), { description: String(err) })
    } finally {
      if (revision === revisionRef.current) setLoadingSource(false)
    }
  }, [applyMarkers, t])

  const loadSources = useCallback(async (preferredFilename?: string) => {
    setLoadingList(true)
    try {
      const next = await ListDiscoveryConnectorSources()
      setSources(next)
      const filename = preferredFilename && next.some((item) => item.filename === preferredFilename)
        ? preferredFilename
        : next[0]?.filename
      if (filename) {
        await loadSource(filename)
      } else {
        revisionRef.current += 1
        setSelectedFilename('')
        setSource('')
        setSavedSource('')
        setValidation(null)
        setValidatedRevision(-1)
      }
    } catch (err) {
      toast.error(t('Failed to load connector definitions'), { description: String(err) })
    } finally {
      setLoadingList(false)
    }
  }, [loadSource, t])

  useEffect(() => {
    if (!open) return
    void loadSources()
  }, [open, loadSources])

  useEffect(() => {
    if (!open || !selectedFilename || loadingSource) return
    const revision = revisionRef.current
    const timer = window.setTimeout(() => {
      void validate(selectedFilename, source, revision)
    }, VALIDATION_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [loadingSource, open, selectedFilename, source, validate])

  useEffect(() => {
    if (!open) {
      validationRequestRef.current += 1
      editorRef.current = null
    }
  }, [open])

  const handleEditorMount: OnMount = (editor) => {
    editorRef.current = editor
    applyMarkers(validation?.diagnostics ?? [])
  }

  const handleSourceChange = (next: string | undefined) => {
    if (mutating) return
    revisionRef.current += 1
    setSource(next ?? '')
    setValidation(null)
    setValidatedRevision(-1)
    setValidationError('')
    applyMarkers([])
  }

  const requestClose = () => {
    if (mutating) return
    if (dirty) {
      setPendingAction({ type: 'close' })
      return
    }
    onOpenChange(false)
  }

  const requestSelect = (filename: string) => {
    if (mutating) return
    if (filename === selectedFilename) return
    if (dirty) {
      setPendingAction({ type: 'select', filename })
      return
    }
    void loadSource(filename)
  }

  const confirmPendingAction = async () => {
    const action = pendingAction
    setPendingAction(null)
    if (!action) return
    if (action.type === 'close') {
      onOpenChange(false)
      return
    }
    if (action.type === 'select') {
      await loadSource(action.filename)
      return
    }
    await restoreSource()
  }

  const saveSource = async () => {
    if (!selectedFilename || !currentRevisionIsValid) return
    setSaving(true)
    try {
      await SaveDiscoveryConnectorSource({ filename: selectedFilename, source })
      setSavedSource(source)
      await loadSources(selectedFilename)
      toast.success(t('Connector definition saved'))
    } catch (err) {
      toast.error(t('Failed to save connector definition'), { description: String(err) })
    } finally {
      setSaving(false)
    }
  }

  const restoreSource = async () => {
    if (!selectedInfo?.bundled) return
    setRestoring(true)
    try {
      await RestoreDiscoveryConnectorSource(selectedInfo.filename)
      await loadSources(selectedInfo.filename)
      toast.success(t('Connector definition restored'))
    } catch (err) {
      toast.error(t('Failed to restore connector definition'), { description: String(err) })
    } finally {
      setRestoring(false)
    }
  }

  const requestRestore = () => setPendingAction({ type: 'restore' })

  return (
    <>
      <Dialog open={open} onOpenChange={(next) => { if (!next) requestClose() }}>
        <DialogContent className="flex h-[min(840px,94vh)] max-w-6xl flex-col gap-3 overflow-hidden p-4">
          <DialogHeader className="shrink-0 pr-8">
            <DialogTitle className="text-base">{t('Connector Definitions')}</DialogTitle>
            <DialogDescription className="text-xs">
              {t('Edit the local HCL definitions used by discovery connectors.')}
            </DialogDescription>
          </DialogHeader>

          <div className="flex min-h-0 flex-1 overflow-hidden rounded-md border border-border">
            <aside className="flex w-64 shrink-0 flex-col border-r border-border bg-muted/20">
              <div className="border-b border-border px-3 py-2 text-xs font-medium">
                {t('Definition files')}
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-2">
                {loadingList && sources.length === 0 ? (
                  <div className="flex items-center gap-2 px-2 py-3 text-xs text-muted-foreground">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t('Loading...')}
                  </div>
                ) : sources.length === 0 ? (
                  <p className="px-2 py-3 text-xs text-muted-foreground">{t('No connector definitions found.')}</p>
                ) : sources.map((item) => (
                  <button
                    key={item.filename}
                    type="button"
                    disabled={mutating}
                    className={`mb-1 w-full rounded-md px-2 py-2 text-left transition-colors ${
                      item.filename === selectedFilename ? 'bg-accent text-accent-foreground' : 'hover:bg-accent/60'
                    }`}
                    onClick={() => requestSelect(item.filename)}
                  >
                    <span className="flex items-center gap-1.5">
                      {item.valid
                        ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        : <XCircle className="h-3.5 w-3.5 shrink-0 text-destructive" />}
                      <span className="min-w-0 flex-1 truncate text-xs font-medium">{item.filename}</span>
                    </span>
                    <span className="mt-1 flex min-h-4 items-center gap-1 pl-5">
                      {item.bundled && <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">{t('Bundled')}</Badge>}
                      {item.name && <span className="truncate text-[10px] text-muted-foreground">{item.name}</span>}
                    </span>
                    {!item.valid && item.diagnostics?.[0] && (
                      <span
                        className="mt-1 block truncate pl-5 text-[10px] text-destructive"
                        title={item.diagnostics[0].detail || item.diagnostics[0].summary}
                      >
                        {item.diagnostics[0].summary}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </aside>

            <section className="flex min-w-0 flex-1 flex-col">
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <FileCode2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="truncate text-sm font-medium">{selectedFilename || t('No definition selected')}</span>
                  {dirty && <Badge variant="outline" className="px-1.5 py-0 text-[10px]">{t('Unsaved')}</Badge>}
                </div>
                <span className="shrink-0 text-[10px] text-muted-foreground">HCL</span>
              </div>

              <div className="flex shrink-0 items-start gap-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{t('Connector definitions can execute local commands or remote shell commands over SSH. Only use trusted definitions.')}</span>
              </div>

              <div className="relative min-h-0 flex-1 bg-[#fffffe] dark:bg-[#1e1e1e]">
                {loadingSource && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/70">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                )}
                {selectedFilename ? (
                  <Editor
                    path={`connector-source:///${selectedFilename}`}
                    language="hcl"
                    value={source}
                    onChange={handleSourceChange}
                    onMount={handleEditorMount}
                    theme={document.documentElement.classList.contains('dark') ? 'vs-dark' : 'light'}
                    options={{
                      automaticLayout: true,
                      fontSize: 13,
                      minimap: { enabled: false },
                      readOnly: mutating,
                      scrollBeyondLastLine: false,
                      tabSize: 2,
                      wordWrap: 'off',
                    }}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                    {t('No definition selected')}
                  </div>
                )}
              </div>

              <div className="flex max-h-40 min-h-[72px] shrink-0 flex-col border-t border-border">
                <div className="flex items-center justify-between px-3 py-1.5 text-xs font-medium">
                  <span>{t('Diagnostics')}</span>
                  <span className="flex items-center gap-1 text-[10px] font-normal text-muted-foreground">
                    {validating && <Loader2 className="h-3 w-3 animate-spin" />}
                    {validationError
                      ? t('Validation request failed')
                      : validating
                        ? t('Validating...')
                        : validation?.valid
                          ? t('Valid connector definition')
                          : validation
                            ? t('Connector definition has errors')
                            : ''}
                  </span>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto border-t border-border px-3 py-2">
                  {validationError ? (
                    <p className="text-xs text-destructive">{validationError}</p>
                  ) : validation?.diagnostics?.length ? (
                    <ul className="space-y-1.5">
                      {validation.diagnostics.map((diagnostic, index) => (
                        <li key={`${diagnostic.summary}-${index}`} className="text-xs">
                          <span className={diagnostic.severity === 'error' ? 'text-destructive' : 'text-amber-600'}>
                            {diagnosticLocation(diagnostic)}{diagnostic.summary}
                          </span>
                          {diagnostic.detail && diagnostic.detail !== diagnostic.summary && (
                            <span className="ml-1 text-muted-foreground">{diagnostic.detail}</span>
                          )}
                        </li>
                      ))}
                    </ul>
                  ) : validation?.valid ? (
                    <p className="flex items-center gap-1.5 text-xs text-emerald-600">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {t('No validation errors.')}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">{t('Validation results will appear here.')}</p>
                  )}
                </div>
              </div>
            </section>
          </div>

          <DialogFooter className="shrink-0 sm:justify-between sm:space-x-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={requestRestore}
              disabled={!selectedInfo?.bundled || restoring || saving}
            >
              {restoring ? <Loader2 className="animate-spin" /> : <RotateCcw />}
              {t('Restore Bundled')}
            </Button>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={requestClose} disabled={mutating}>{t('Close')}</Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void validate(selectedFilename, source, revisionRef.current)}
                disabled={!selectedFilename || loadingSource || validating || mutating}
              >
                {validating && <Loader2 className="animate-spin" />}
                {t('Validate')}
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void saveSource()}
                disabled={!dirty || !currentRevisionIsValid || saving || restoring}
              >
                {saving && <Loader2 className="animate-spin" />}
                {t('Save')}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingAction !== null} onOpenChange={(next) => { if (!next) setPendingAction(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingAction?.type === 'restore' ? t('Restore bundled version?') : t('Discard unsaved changes?')}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingAction?.type === 'restore'
                ? t('This replaces the selected connector definition file with the bundled version and reloads it immediately.')
                : t('Your unsaved connector definition changes will be lost.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={restoring}>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className={pendingAction?.type === 'restore' ? '' : 'bg-destructive text-destructive-foreground hover:bg-destructive/90'}
              disabled={restoring}
              onClick={() => void confirmPendingAction()}
            >
              {pendingAction?.type === 'restore' ? t('Restore Bundled') : t('Discard')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function diagnosticToMarker(diagnostic: discovery.ConnectorDiagnostic): monaco.editor.IMarkerData {
  const startLineNumber = Math.max(1, diagnostic.startLine || 1)
  const startColumn = Math.max(1, diagnostic.startColumn || 1)
  const endLineNumber = Math.max(startLineNumber, diagnostic.endLine || startLineNumber)
  const endColumn = Math.max(
    endLineNumber === startLineNumber ? startColumn + 1 : 1,
    diagnostic.endColumn || (endLineNumber === startLineNumber ? startColumn + 1 : 1),
  )
  return {
    severity: diagnostic.severity === 'error'
      ? monaco.MarkerSeverity.Error
      : diagnostic.severity === 'warning'
        ? monaco.MarkerSeverity.Warning
        : monaco.MarkerSeverity.Info,
    message: diagnostic.detail && diagnostic.detail !== diagnostic.summary
      ? `${diagnostic.summary}\n${diagnostic.detail}`
      : diagnostic.summary,
    startLineNumber,
    startColumn,
    endLineNumber,
    endColumn,
  }
}

function diagnosticLocation(diagnostic: discovery.ConnectorDiagnostic): string {
  if (!diagnostic.startLine) return ''
  return `${diagnostic.startLine}:${diagnostic.startColumn || 1} `
}
