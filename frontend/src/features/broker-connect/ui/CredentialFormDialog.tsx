import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'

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
  AddProfileCredential,
  TestConnectionDirect,
  type profile as profileModel,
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
import { credentialDisplayName } from '../lib/schemas'

const schema = z.object({
  name: z.string(),
  mechanism: z.string(),
  password: z.string().min(1, 'Required'),
  adminAuthMode: z.string(),
  adminPassword: z.string(),
}).superRefine((data, ctx) => {
  if (data.adminAuthMode === 'TOKEN' && !data.adminPassword) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Required', path: ['adminPassword'] })
  }
})

type FormValues = z.infer<typeof schema>

interface Props {
  profileId: string
  open: boolean
  onOpenChange: (v: boolean) => void
}

export function CredentialFormDialog({ profileId, open, onOpenChange }: Props) {
  const { upsertProfile, profiles } = useProfileStore()
  const { t } = useI18n()
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<string | null>(null)
  const [autoTesting, setAutoTesting] = useState(false)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      mechanism: 'TOKEN',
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
  }, [open, form])

  const currentProfile = profiles.find((p) => p.id === profileId)

  const buildAuthConfig = (values: FormValues) => {
    return { mode: values.mechanism } as unknown as profileModel.AuthConfig
  }

  const buildAdminAuthConfig = (values: FormValues) => {
    return { mode: values.adminAuthMode === 'TOKEN' ? 'TOKEN' : 'NONE' } as unknown as profileModel.AuthConfig
  }

  const handleTest = async () => {
    if (!currentProfile) return
    const values = form.getValues()
    setTesting(true)
    setTestResult(null)
    try {
      await TestConnectionDirect(
        currentProfile.pulsar?.serviceURL ?? 'pulsar://localhost:6650',
        currentProfile.pulsar?.adminURL ?? 'http://localhost:8080',
        currentProfile.tls as unknown as profileModel.TLSConfig,
        buildAuthConfig(values),
        values.password,
        values.adminAuthMode,
        buildAdminAuthConfig(values),
        values.adminPassword,
      )
      setTestResult('Connection successful')
    } catch (err) {
      const message = String(err)
      setTestResult(message)
      toast.error(t('Connection failed'), { description: message.split('\n')[0] })
    } finally {
      setTesting(false)
    }
  }

  const onSubmit = async (values: FormValues) => {
    if (!currentProfile) return

    const auth = buildAuthConfig(values)

    setAutoTesting(true)
    setTestResult(null)
    try {
      await TestConnectionDirect(
        currentProfile.pulsar?.serviceURL ?? 'pulsar://localhost:6650',
        currentProfile.pulsar?.adminURL ?? 'http://localhost:8080',
        currentProfile.tls as unknown as profileModel.TLSConfig,
        auth,
        values.password,
        values.adminAuthMode,
        buildAdminAuthConfig(values),
        values.adminPassword,
      )
    } catch (err) {
      const message = String(err)
      setTestResult(message)
      toast.error(t('Connection failed'), { description: message.split('\n')[0] })
      setAutoTesting(false)
      return
    }
    setAutoTesting(false)

    try {
      const newCred = await AddProfileCredential(profileId, {
        id: '',
        name: credentialDisplayName(values.name, currentProfile.credentials?.map((c) => c.name) ?? []),
        auth,
        token: values.password,
        adminAuthMode: values.adminAuthMode,
        adminAuth: buildAdminAuthConfig(values),
        adminToken: values.adminAuthMode === 'TOKEN' ? values.adminPassword : '',
      } as unknown as profileModel.NamedCredential) as unknown as NamedCredential

      const latestProfile = profiles.find((p) => p.id === profileId)
      if (latestProfile) {
        upsertProfile({ ...latestProfile, credentials: [...(latestProfile.credentials ?? []), newCred] })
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
                  <FormLabel>{t('Token name (optional)')}</FormLabel>
                  <FormControl>
                    <Input placeholder="Default" {...field} />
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
                    <span className="text-muted-foreground">(stored in .topicconsole.json)</span>
                  </FormLabel>
                  <FormControl>
                    <Input {...field} />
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
                      <SelectItem value="TOKEN">{t('Separate admin token')}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {form.watch('adminAuthMode') === 'TOKEN' && (
              <FormField
                control={form.control}
                name="adminPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Admin Bearer Token</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            {testResult && (
              <p className={`text-xs whitespace-pre-wrap break-words ${testResult === 'Connection successful' ? 'text-green-600' : 'text-destructive'}`}>
                {testResult}
              </p>
            )}

            {form.formState.errors.root && (
              <p className="text-xs text-destructive">{form.formState.errors.root.message}</p>
            )}

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleTest} disabled={testing || !currentProfile}>
                {testing ? <Loader2 className="animate-spin" /> : 'Test'}
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting || autoTesting || !currentProfile}>
                {(form.formState.isSubmitting || autoTesting) && <Loader2 className="animate-spin" />}
                Save
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  )
}
