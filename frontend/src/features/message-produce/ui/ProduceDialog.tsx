import { useState } from 'react'
import { Controller, useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Editor from '@monaco-editor/react'
import { toast } from 'sonner'
import { ChevronDown, ChevronRight, Plus, Trash2, Loader2, Send } from 'lucide-react'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/shared/ui/dialog'
import { Button } from '@/shared/ui/button'
import { Input } from '@/shared/ui/input'
import { Label } from '@/shared/ui/label'
import { ProduceMessage, type broker } from '@shared/api'
import { useI18n } from '@/shared/lib/i18n'
import '../lib/monaco'

function prettyJson(str: string): string {
  try {
    return JSON.stringify(JSON.parse(str), null, 2)
  } catch {
    return str
  }
}

const schema = z.object({
  key: z.string(),
  value: z.string().min(1, 'Value is required'),
  headers: z.array(z.object({ key: z.string(), value: z.string() })),
})

type FormData = z.infer<typeof schema>

interface Props {
  profileId: string
  profileName?: string
  topic: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ProduceDialog({ profileId, profileName, topic, open, onOpenChange }: Props) {
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const { t } = useI18n()

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { key: '', value: '', headers: [] },
  })

  const { fields, append, remove } = useFieldArray({ control, name: 'headers' })

  const onSubmit = async (data: FormData) => {
    setResult(null)
    try {
      await ProduceMessage(profileId, {
        topic,
        partition: -1,
        key: data.key,
        value: data.value,
        headers: data.headers,
      } as unknown as broker.ProduceRequest)
      toast.success(t('Message produced'))
      reset()
      onOpenChange(false)
    } catch (err) {
      setResult({ ok: false, msg: `✗ ${String(err)}` })
    }
  }

  const handleOpenChange = (v: boolean) => {
    if (!v) { reset(); setResult(null); setOptionsOpen(false) }
    onOpenChange(v)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Send className="h-4 w-4 text-primary" />
            {t('Produce Message')}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1 text-xs text-muted-foreground">
            <p>
              {profileName && (
                <>
                  <span className="font-medium text-foreground/80">{profileName}</span>
                  {' / '}
                </>
              )}
              <span className="font-mono break-all">{topic}</span>
            </p>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <Label htmlFor="value">{t('Value')}</Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-xs"
                onClick={() => setValue('value', prettyJson(getValues('value') ?? ''), { shouldValidate: false })}
              >
                {t('Format JSON')}
              </Button>
            </div>
            <Controller
              control={control}
              name="value"
              render={({ field }) => (
                <div className="h-[min(30rem,60vh)] overflow-hidden rounded-md border border-input bg-[#fffffe] dark:bg-[#1e1e1e]">
                  <Editor
                    language="json"
                    value={field.value}
                    onChange={(v) => field.onChange(v ?? '')}
                    theme={document.documentElement.classList.contains('dark') ? 'vs-dark' : 'light'}
                    options={{
                      automaticLayout: true,
                      fontSize: 13,
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      tabSize: 2,
                      wordWrap: 'on',
                      lineNumbers: 'off',
                      folding: false,
                      // JSON is registered highlight-only (see ../lib/monaco), so
                      // no completion source remains; keep the popup suppressed.
                      quickSuggestions: false,
                      suggestOnTriggerCharacters: false,
                      renderLineHighlight: 'none',
                      overviewRulerLanes: 0,
                      padding: { top: 8, bottom: 8 },
                      scrollbar: { verticalScrollbarSize: 8, horizontalScrollbarSize: 8 },
                    }}
                  />
                </div>
              )}
            />
            {errors.value && (
              <p className="text-xs text-destructive">{errors.value.message}</p>
            )}
          </div>

          <div className="space-y-3">
            <button
              type="button"
              aria-expanded={optionsOpen}
              className="flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              onClick={() => setOptionsOpen((v) => !v)}
            >
              {optionsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
              {t('Options')}
            </button>

            {optionsOpen && (
              <div className="space-y-3 rounded-md border border-border p-3">
                <div className="space-y-1">
                  <Label htmlFor="key">{t('Key')}</Label>
                  <Input id="key" placeholder={t('(empty)')} {...register('key')} />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label>{t('Headers')}</Label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 gap-1 px-2 text-xs"
                      onClick={() => append({ key: '', value: '' })}
                    >
                      <Plus className="h-3 w-3" />
                      {t('Add')}
                    </Button>
                  </div>
                  {fields.map((field, idx) => (
                    <div key={field.id} className="flex gap-2">
                      <Input
                        placeholder={t('Key')}
                        className="h-7 text-xs"
                        {...register(`headers.${idx}.key`)}
                      />
                      <Input
                        placeholder={t('Value')}
                        className="h-7 text-xs"
                        {...register(`headers.${idx}.value`)}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => remove(idx)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {result && (
            <p className={result.ok ? 'text-sm text-green-500' : 'text-sm text-destructive'}>
              {result.msg}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              {t('Cancel')}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('Produce')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
