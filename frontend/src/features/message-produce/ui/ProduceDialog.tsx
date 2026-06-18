import { useState } from 'react'
import { useForm, useFieldArray, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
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
import { JsonHighlight } from '@/shared/ui/json-highlight'
import { ProduceMessage, type broker } from '@shared/api'
import { useI18n } from '@/shared/lib/i18n'

function prettyJson(str: string): string {
  try {
    return JSON.stringify(JSON.parse(str), null, 2)
  } catch {
    return str
  }
}

function isValidJson(str: string): boolean {
  try {
    JSON.parse(str)
    return true
  } catch {
    return false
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
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { key: '', value: '', headers: [] },
  })

  const watchedValue = useWatch({ control, name: 'value' })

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
      <DialogContent className="max-w-lg">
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
                variant="ghost"
                size="sm"
                className="h-5 px-2 text-xs"
                onClick={() => setValue('value', prettyJson(watchedValue ?? ''))}
              >
                {t('Format JSON')}
              </Button>
            </div>
            <textarea
              id="value"
              rows={5}
              className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm font-mono shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring resize-y"
              placeholder='{"key": "value"}'
              {...register('value')}
            />
            {errors.value && (
              <p className="text-xs text-destructive">{errors.value.message}</p>
            )}
            {watchedValue && isValidJson(watchedValue) && (
              <pre className="bg-muted/30 rounded p-2 font-mono text-xs overflow-auto max-h-40 whitespace-pre-wrap break-all">
                <JsonHighlight code={prettyJson(watchedValue)} />
              </pre>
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
