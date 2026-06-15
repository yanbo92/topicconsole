import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'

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

import {
  AddBrokerCredential,
  SetNamedCredentialAdminPassword,
  SetNamedCredentialPassword,
  TestConnectionDirect,
  type profile,
} from '@shared/api'
import { useProfileStore, type NamedCredential } from '@entities/profile'
import { useI18n } from '@/shared/lib/i18n'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'

const schema = z.object({
  name: z.string().min(1, 'Required'),
  mechanism: z.string(),
  password: z.string().min(1, 'Required'),
  adminAuthMode: z.string(),
  adminPassword: z.string(),
}).superRefine((data, ctx) => {
  if (data.adminAuthMode === 'OAUTHBEARER' && !data.adminPassword) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Required', path: ['adminPassword'] })
  }
})

type FormValues = z.infer<typeof schema>

interface Props {
  profileId: string
  brokerId: string
  open: boolean
  onOpenChange: (v: boolean) => void
}

export function CredentialFormDialog({ profileId, brokerId, open, onOpenChange }: Props) {
  const { upsertProfile, profiles } = useProfileStore()
  const { t } = useI18n()
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<string | null>(null)
  const [autoTesting, setAutoTesting] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      mechanism: 'OAUTHBEARER',
      password: '',
      adminAuthMode: 'SAME',
      adminPassword: '',
    },
  })

  useEffect(() => {
    if (open) {
      form.reset()
      setTestResult(null)
      setAutoTesting(false)
    }
  }, [open])

  const currentBroker = profiles
    .find((p) => p.id === profileId)
    ?.brokers.find((b) => b.id === brokerId)

  const buildSaslConfig = (values: FormValues) => {
    return {
      mechanism: values.mechanism,
      username: '',
      oauthTokenURL: '',
      oauthClientID: '',
      oauthScopes: [],
      oauthExtensions: {},
    } as unknown as profile.SASLConfig
  }

  const buildAdminSaslConfig = (values: FormValues) => {
    if (values.adminAuthMode !== 'OAUTHBEARER') {
      return { mechanism: '', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [] } as unknown as profile.SASLConfig
    }
    return {
      mechanism: 'OAUTHBEARER',
      username: '',
      oauthTokenURL: '',
      oauthClientID: '',
      oauthScopes: [],
      oauthExtensions: {},
    } as unknown as profile.SASLConfig
  }

  const handleTest = async () => {
    if (!currentBroker) return
    const values = form.getValues()
    setTesting(true)
    setTestResult(null)
    try {
      await TestConnectionDirect(
        currentBroker.addresses,
        currentBroker.pulsar?.adminURL ?? 'http://localhost:18081',
        currentBroker.pulsar?.tenant ?? 'public',
        currentBroker.pulsar?.namespace ?? 'default',
        currentBroker.tls as unknown as profile.TLSConfig,
        buildSaslConfig(values),
        values.password,
        values.adminAuthMode,
        buildAdminSaslConfig(values),
        values.adminPassword
      )
      setTestResult('Connection successful')
    } catch (err) {
      setTestResult(String(err))
    } finally {
      setTesting(false)
    }
  }

  const onSubmit = async (values: FormValues) => {
    if (!currentBroker) return

    const sasl = buildSaslConfig(values)

    // Auto-test before saving
    setAutoTesting(true)
    setTestResult(null)
    try {
      await TestConnectionDirect(
        currentBroker.addresses,
        currentBroker.pulsar?.adminURL ?? 'http://localhost:18081',
        currentBroker.pulsar?.tenant ?? 'public',
        currentBroker.pulsar?.namespace ?? 'default',
        currentBroker.tls as unknown as profile.TLSConfig,
        sasl,
        values.password,
        values.adminAuthMode,
        buildAdminSaslConfig(values),
        values.adminPassword
      )
    } catch (err) {
      setTestResult(String(err))
      setAutoTesting(false)
      return
    }
    setAutoTesting(false)

    try {
      const newCred = await AddBrokerCredential(profileId, brokerId, {
        id: '',
        name: values.name,
        sasl,
        adminAuthMode: values.adminAuthMode,
        adminSASL: buildAdminSaslConfig(values),
      } as unknown as profile.NamedCredential) as unknown as NamedCredential

      if (values.password) {
        await SetNamedCredentialPassword(profileId, brokerId, newCred.id, values.password)
      }
      if (values.adminAuthMode === 'OAUTHBEARER' && values.adminPassword) {
        await SetNamedCredentialAdminPassword(profileId, brokerId, newCred.id, values.adminPassword)
      }

      const currentProfile = profiles.find((p) => p.id === profileId)
      if (currentProfile) {
        const updatedBrokers = currentProfile.brokers.map((b) =>
          b.id === brokerId
            ? { ...b, credentials: [...(b.credentials ?? []), newCred] }
            : b
        )
        upsertProfile({ ...currentProfile, brokers: updatedBrokers })
      }

      onOpenChange(false)
    } catch (err) {
      form.setError('root', { message: String(err) })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Token</DialogTitle>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder="admin" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    Bearer Token{' '}
                    <span className="text-muted-foreground">(stored in keychain)</span>
                  </FormLabel>
                  <FormControl>
                    <Input type="password" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="adminAuthMode"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('Admin auth')}</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="SAME">{t('Same token')}</SelectItem>
                      <SelectItem value="NONE">{t('No admin auth')}</SelectItem>
                      <SelectItem value="OAUTHBEARER">{t('Separate admin token')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            {form.watch('adminAuthMode') === 'OAUTHBEARER' && (
              <FormField
                control={form.control}
                name="adminPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      {t('Admin Bearer Token')}{' '}
                      <span className="text-muted-foreground">{t('(stored in keychain)')}</span>
                    </FormLabel>
                    <FormControl>
                      <Input type="password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}
            {form.formState.errors.root && (
              <p className="text-sm text-destructive">{form.formState.errors.root.message}</p>
            )}
            {testResult && (
              <p className={testResult === 'Connection successful' ? 'text-sm text-green-500' : 'text-sm text-destructive'}>
                {testResult}
              </p>
            )}
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" size="sm" onClick={handleTest} disabled={testing || !currentBroker}>
                {testing && <Loader2 className="animate-spin" />}
                Test Connection
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting || autoTesting}>
                {(form.formState.isSubmitting || autoTesting) && <Loader2 className="animate-spin" />}
                {autoTesting ? 'Testing...' : 'Add'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
