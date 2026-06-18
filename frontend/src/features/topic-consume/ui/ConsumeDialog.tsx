import { useState } from 'react'
import { Loader2, Users } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import { Button } from '@/shared/ui/button'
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
import { Label } from '@/shared/ui/label'

import { StartConsumer } from '@shared/api'
import { useSessionStore } from '@entities/session'
import { useI18n } from '@/shared/lib/i18n'

const schema = z.object({
  subscriptionName: z.string().min(1, 'Subscription name is required'),
})

type FormValues = z.infer<typeof schema>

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
  const [startPosition, setStartPosition] = useState<'latest' | 'earliest'>('latest')
  const [error, setError] = useState<string | null>(null)
  const { t } = useI18n()

  const addSession = useSessionStore((s) => s.addSession)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { subscriptionName: '' },
  })

  const onSubmit = async ({ subscriptionName }: FormValues) => {
    setError(null)
    try {
      const sessionId = await StartConsumer(profileId, topic, subscriptionName, startPosition)
      addSession({
        id: sessionId,
        profileId,
        profileName,
        topic,
        startPosition,
        mode: 'consumer',
        subscriptionName,
      })
      onOpenChange(false)
      form.reset()
    } catch (err) {
      setError(String(err))
    }
  }

  return (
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
                {t('Used only when creating a new subscription.')}
              </p>
              <div className="flex gap-3">
                {(['latest', 'earliest'] as const).map((opt) => (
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
                    <span>{t(opt === 'latest' ? 'Latest' : 'Earliest')}</span>
                  </label>
                ))}
              </div>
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
  )
}
