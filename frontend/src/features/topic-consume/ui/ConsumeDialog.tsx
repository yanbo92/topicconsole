import { useState } from 'react'
import { Loader2, Users } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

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
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form'
import { Input } from '@/shared/ui/input'
import { DateTimePicker } from '@/shared/ui/date-time-picker'
import { Label } from '@/shared/ui/label'

import { StartConsumer, StartConsumerAtTimestamp, SubscriptionExists } from '@shared/api'
import { useSessionStore } from '@entities/session'
import { useAvroDecodeOptions } from '@/shared/lib/useAvroDecodeOptions'
import { useStreamBufferLimit } from '@/shared/lib/useStreamBufferLimit'
import { useI18n } from '@/shared/lib/i18n'

const schema = z.object({
  subscriptionName: z.string().min(1, 'Subscription name is required'),
})

type FormValues = z.infer<typeof schema>
type StartPosition = 'latest' | 'earliest' | 'timestamp'

interface PendingWarning {
  subscriptionName: string
  timestampMs: number
  variant: 'existing' | 'unverified'
}

interface Props {
  profileId: string
  profileName: string
  topic: string
  open: boolean
  onOpenChange: (v: boolean) => void
}

export function ConsumeDialog({
  profileId,
  profileName,
  topic,
  open,
  onOpenChange,
}: Props) {
  const [startPosition, setStartPosition] = useState<StartPosition>('latest')
  const [publishTime, setPublishTime] = useState('')
  const [pendingWarning, setPendingWarning] = useState<PendingWarning | null>(null)
  const [confirmingWarning, setConfirmingWarning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { t } = useI18n()
  const { options: avroDecodeOptions } = useAvroDecodeOptions()
  const [streamBufferLimit] = useStreamBufferLimit()

  const addSession = useSessionStore((s) => s.addSession)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { subscriptionName: '' },
  })

  const finishStart = (
    sessionId: string,
    subscriptionName: string,
    displayStartPosition: string,
    timestampMs?: number,
  ) => {
    addSession({
      id: sessionId,
      profileId,
      profileName,
      topic,
      startPosition: displayStartPosition,
      startMode: timestampMs === undefined ? startPosition : 'timestamp',
      startTimestampMs: timestampMs,
      mode: 'consumer',
      subscriptionName,
    })
    onOpenChange(false)
    form.reset()
    setPublishTime('')
    setPendingWarning(null)
  }

  const startAtTimestamp = async (subscriptionName: string, timestampMs: number) => {
    const sessionId = await StartConsumerAtTimestamp(profileId, topic, subscriptionName, timestampMs, avroDecodeOptions, streamBufferLimit)
    finishStart(sessionId, subscriptionName, `publish time: ${formatPublishTime(timestampMs)}`, timestampMs)
  }

  const onSubmit = async ({ subscriptionName }: FormValues) => {
    const trimmedSubscriptionName = subscriptionName.trim()
    setError(null)
    if (!trimmedSubscriptionName) {
      setError('Subscription name is required')
      return
    }
    try {
      if (startPosition === 'timestamp') {
        const timestampMs = toUnixMillis(publishTime)
        if (timestampMs === undefined || timestampMs <= 0) {
          setError('Invalid publish time')
          return
        }

        try {
          const exists = await SubscriptionExists(profileId, topic, trimmedSubscriptionName)
          if (exists) {
            setPendingWarning({ subscriptionName: trimmedSubscriptionName, timestampMs, variant: 'existing' })
            return
          }
        } catch {
          setPendingWarning({ subscriptionName: trimmedSubscriptionName, timestampMs, variant: 'unverified' })
          return
        }

        await startAtTimestamp(trimmedSubscriptionName, timestampMs)
        return
      }

      const sessionId = await StartConsumer(profileId, topic, trimmedSubscriptionName, startPosition, avroDecodeOptions, streamBufferLimit)
      finishStart(sessionId, trimmedSubscriptionName, startPosition)
    } catch (err) {
      setError(String(err))
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" />
              {t('Subscribe to Topic')}
            </DialogTitle>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="space-y-1 text-xs text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground/80">{profileName}</span>
                  {' / '}
                  <span className="font-mono break-all">{topic}</span>
                </p>
              </div>

              <FormField
                control={form.control}
                name="subscriptionName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Subscription Name')}</FormLabel>
                    <FormControl>
                      <Input placeholder="my-subscription" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="space-y-2">
                <Label className="text-xs">{t('Start From')}</Label>
                <p className="text-xs text-muted-foreground -mt-1">
                  {startPosition === 'timestamp'
                    ? t('Publish time seeks the subscription cursor before consuming.')
                    : t('Used only when creating a new subscription.')}
                </p>
                <div className="flex flex-col gap-2">
                  {(
                    [
                      { value: 'latest', label: 'Latest' },
                      { value: 'earliest', label: 'Earliest' },
                      { value: 'timestamp', label: 'Publish time' },
                    ] as const
                  ).map(({ value: opt, label }) => (
                    <label
                      key={opt}
                      className="flex items-center gap-1.5 text-sm cursor-pointer"
                    >
                      <input
                        type="radio"
                        value={opt}
                        checked={startPosition === opt}
                        onChange={() => setStartPosition(opt)}
                        className="accent-primary"
                      />
                      <span>{t(label)}</span>
                    </label>
                  ))}
                </div>
                {startPosition === 'timestamp' && (
                  <DateTimePicker
                    value={publishTime}
                    onChange={setPublishTime}
                    className="h-8 text-xs font-mono"
                    ariaLabel={t('Publish time')}
                  />
                )}
              </div>

              {error && <p className="text-xs text-destructive">{error}</p>}

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  {t('Cancel')}
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting}>
                  {form.formState.isSubmitting && <Loader2 className="animate-spin" />}
                  {t('Subscribe')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={pendingWarning !== null} onOpenChange={(next) => {
        if (!next) setPendingWarning(null)
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {t(pendingWarning?.variant === 'existing'
                ? 'Move existing subscription cursor?'
                : 'Subscription existence could not be verified')}
            </AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                {pendingWarning?.variant === 'existing' ? (
                  <>
                    <p>{t('Subscription "{name}" already exists on this topic.').replace('{name}', pendingWarning.subscriptionName)}</p>
                    <p>{t('Starting from a publish time will seek that subscription and change where future consumers resume.')}</p>
                    <p>{t('Continue only if you intend to move this subscription cursor.')}</p>
                  </>
                ) : (
                  <>
                    <p>{t('TopicConsole could not confirm whether "{name}" already exists.').replace('{name}', pendingWarning?.subscriptionName ?? '')}</p>
                    <p>{t('If it does, starting from a publish time will move that subscription cursor.')}</p>
                  </>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={confirmingWarning}>{t('Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={confirmingWarning || pendingWarning === null}
              onClick={() => {
                if (!pendingWarning) return
                setConfirmingWarning(true)
                void startAtTimestamp(pendingWarning.subscriptionName, pendingWarning.timestampMs)
                  .catch((err) => setError(String(err)))
                  .finally(() => {
                    setConfirmingWarning(false)
                    setPendingWarning(null)
                  })
              }}
            >
              {confirmingWarning && <Loader2 className="animate-spin" />}
              {t(pendingWarning?.variant === 'existing' ? 'Seek and subscribe' : 'Continue and subscribe')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

function toUnixMillis(value: string): number | undefined {
  if (!value) return undefined
  const ms = new Date(value).getTime()
  return Number.isNaN(ms) ? undefined : ms
}

function formatPublishTime(timestampMs: number): string {
  return new Date(timestampMs).toLocaleString()
}
