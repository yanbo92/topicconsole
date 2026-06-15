import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Trash2, Plus, UserCheck, KeyRound, Check, X } from 'lucide-react'

import { Button } from '@/shared/ui/button'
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'

import {
  AddBrokerCredential,
  DeleteBrokerCredential,
  SetNamedCredentialAdminPassword,
  SetNamedCredentialPassword,
  SwitchBrokerCredential,
  TestConnectionDirect,
  type profile,
} from '@shared/api'
import { useProfileStore, type Broker, type NamedCredential } from '@entities/profile'
import { useI18n } from '@/shared/lib/i18n'
import { credSchema, type CredFormValues } from '../lib/schemas'
import { useConnectionTest } from '../lib/use-connection-test'

interface UsersTabProps {
  profileId: string
  broker: Broker
  credentials: NamedCredential[]
  activeCredentialID?: string
}

export function UsersTab({ profileId, broker, credentials, activeCredentialID }: UsersTabProps) {
  const [addingCred, setAddingCred] = useState(false)
  const [credDeleteTarget, setCredDeleteTarget] = useState<NamedCredential | null>(null)
  const [updatingCredId, setUpdatingCredId] = useState<string | null>(null)
  const [updatePassword, setUpdatePassword] = useState('')
  const [updateAdminPassword, setUpdateAdminPassword] = useState('')
  const [updateSaving, setUpdateSaving] = useState(false)
  const { upsertProfile, profiles } = useProfileStore()
  const { t } = useI18n()
  const credTest = useConnectionTest()

  const handleUpdatePassword = async (credId: string) => {
    const cred = credentials.find((c) => c.id === credId)
    if (!updatePassword && !(cred?.adminAuthMode === 'OAUTHBEARER' && updateAdminPassword)) return
    setUpdateSaving(true)
    try {
      if (updatePassword) {
        await SetNamedCredentialPassword(profileId, broker.id, credId, updatePassword)
      }
      if (cred?.adminAuthMode === 'OAUTHBEARER' && updateAdminPassword) {
        await SetNamedCredentialAdminPassword(profileId, broker.id, credId, updateAdminPassword)
      }
      // Evict pooled client so next operation uses the new token
      if (activeCredentialID === credId) {
        await SwitchBrokerCredential(profileId, broker.id, credId)
      }
      setUpdatingCredId(null)
      setUpdatePassword('')
      setUpdateAdminPassword('')
    } catch {
      // keep form open on error
    } finally {
      setUpdateSaving(false)
    }
  }

  const credForm = useForm<CredFormValues>({
    resolver: zodResolver(credSchema),
    defaultValues: {
      credName: '',
      credMechanism: 'OAUTHBEARER',
      credPassword: '',
      credAdminAuthMode: 'SAME',
      credAdminPassword: '',
    },
  })

  const adminSASL = (mode: string) => (
    mode === 'OAUTHBEARER'
      ? { mechanism: 'OAUTHBEARER', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [], oauthExtensions: {} }
      : { mechanism: '', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [] }
  ) as unknown as profile.SASLConfig

  const currentAdminURL = broker.pulsar?.adminURL ?? 'http://localhost:18081'
  const currentTenant = broker.pulsar?.tenant ?? 'public'
  const currentNamespace = broker.pulsar?.namespace ?? 'default'

  const handleCredTest = async () => {
    const values = credForm.getValues()
    await credTest.runTest(() =>
      TestConnectionDirect(
        broker.addresses,
        currentAdminURL,
        currentTenant,
        currentNamespace,
        broker.tls as unknown as profile.TLSConfig,
        { mechanism: 'OAUTHBEARER', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [] } as unknown as profile.SASLConfig,
        values.credPassword,
        values.credAdminAuthMode,
        adminSASL(values.credAdminAuthMode),
        values.credAdminPassword
      )
    )
  }

  const handleAddCredential = async (values: CredFormValues) => {
    // Auto-test before saving
    const ok = await credTest.runTest(() =>
      TestConnectionDirect(
        broker.addresses,
        currentAdminURL,
        currentTenant,
        currentNamespace,
        broker.tls as unknown as profile.TLSConfig,
        { mechanism: 'OAUTHBEARER', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [] } as unknown as profile.SASLConfig,
        values.credPassword,
        values.credAdminAuthMode,
        adminSASL(values.credAdminAuthMode),
        values.credAdminPassword
      )
    )
    if (!ok) return

    try {
      const newCred = await AddBrokerCredential(profileId, broker.id, {
        id: '',
        name: values.credName,
        sasl: {
          mechanism: 'OAUTHBEARER',
          username: '',
          oauthTokenURL: '',
          oauthClientID: '',
          oauthScopes: [],
        },
        adminAuthMode: values.credAdminAuthMode,
        adminSASL: adminSASL(values.credAdminAuthMode),
      } as unknown as profile.NamedCredential) as unknown as NamedCredential

      if (values.credPassword) {
        await SetNamedCredentialPassword(profileId, broker.id, newCred.id, values.credPassword)
      }
      if (values.credAdminAuthMode === 'OAUTHBEARER' && values.credAdminPassword) {
        await SetNamedCredentialAdminPassword(profileId, broker.id, newCred.id, values.credAdminPassword)
      }

      const currentProfile = profiles.find((p) => p.id === profileId)
      if (currentProfile) {
        const updatedBrokers = currentProfile.brokers.map((b) =>
          b.id === broker.id
            ? { ...b, credentials: [...(b.credentials ?? []), newCred] }
            : b
        )
        upsertProfile({ ...currentProfile, brokers: updatedBrokers })
      }

      credForm.reset()
      setAddingCred(false)
      credTest.resetResult()
    } catch (err) {
      credForm.setError('root', { message: String(err) })
    }
  }

  const handleDeleteCredential = async (cred: NamedCredential) => {
    await DeleteBrokerCredential(profileId, broker.id, cred.id)
    const currentProfile = profiles.find((p) => p.id === profileId)
    if (currentProfile) {
      const updatedBrokers = currentProfile.brokers.map((b) =>
        b.id === broker.id
          ? { ...b, credentials: (b.credentials ?? []).filter((c) => c.id !== cred.id) }
          : b
      )
      upsertProfile({ ...currentProfile, brokers: updatedBrokers })
    }
    setCredDeleteTarget(null)
  }

  return (
    <>
      <div className="space-y-3">
        {credentials.length === 0 && !addingCred && (
          <p className="text-xs text-muted-foreground">No named credentials yet.</p>
        )}
        {credentials.map((cred) => (
          <div key={cred.id} className="space-y-2">
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <div className="min-w-0">
                <p className="text-sm font-medium truncate">{cred.name}</p>
                <p className="text-xs text-muted-foreground">{cred.sasl.mechanism} {cred.sasl.username && `· ${cred.sasl.username}`}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {activeCredentialID === cred.id && (
                  <UserCheck className="h-3.5 w-3.5 text-primary" aria-label="Active" />
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => { setUpdatingCredId(updatingCredId === cred.id ? null : cred.id); setUpdatePassword(''); setUpdateAdminPassword('') }}
                  aria-label="Update token"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-destructive hover:text-destructive"
                  onClick={() => setCredDeleteTarget(cred)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
            {updatingCredId === cred.id && (
              <div className="space-y-2 px-3">
                <div className="flex items-center gap-2">
                  <Input
                    type="password"
                    placeholder={t('New token')}
                    className="h-7 text-xs flex-1"
                    value={updatePassword}
                    onChange={(e) => setUpdatePassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleUpdatePassword(cred.id)}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={updateSaving || (!updatePassword && !(cred.adminAuthMode === 'OAUTHBEARER' && updateAdminPassword))}
                    onClick={() => handleUpdatePassword(cred.id)}
                  >
                    {updateSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => { setUpdatingCredId(null); setUpdatePassword(''); setUpdateAdminPassword('') }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
                {cred.adminAuthMode === 'OAUTHBEARER' && (
                  <Input
                    type="password"
                    placeholder={t('New admin token')}
                    className="h-7 text-xs"
                    value={updateAdminPassword}
                    onChange={(e) => setUpdateAdminPassword(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleUpdatePassword(cred.id)}
                  />
                )}
              </div>
            )}
          </div>
        ))}

        {addingCred ? (
          <Form {...credForm}>
            <form onSubmit={credForm.handleSubmit(handleAddCredential)} className="space-y-3 rounded-md border border-border p-3">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">{t('New Token')}</p>
              <FormField
                control={credForm.control}
                name="credName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">{t('Name')}</FormLabel>
                    <FormControl>
                      <Input placeholder="admin" className="h-8 text-sm" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={credForm.control}
                name="credPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">{t('Bearer Token')} <span className="text-muted-foreground">{t('(stored in keychain)')}</span></FormLabel>
                    <FormControl>
                      <Input type="password" className="h-8 text-sm" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={credForm.control}
                name="credAdminAuthMode"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-xs">{t('Admin auth')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-8 text-sm">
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
              {credForm.watch('credAdminAuthMode') === 'OAUTHBEARER' && (
                <FormField
                  control={credForm.control}
                  name="credAdminPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-xs">{t('Admin Bearer Token')} <span className="text-muted-foreground">{t('(stored in keychain)')}</span></FormLabel>
                      <FormControl>
                        <Input type="password" className="h-8 text-sm" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}
              {credForm.formState.errors.root && (
                <p className="text-xs text-destructive">{credForm.formState.errors.root.message}</p>
              )}
              {credTest.testResult && (
                <p className={credTest.testResult === 'Connection successful' ? 'text-xs text-green-500' : 'text-xs text-destructive'}>
                  {credTest.testResult}
                </p>
              )}
              <div className="flex gap-2">
                <Button type="submit" size="sm" disabled={credForm.formState.isSubmitting || credTest.testing}>
                  {(credForm.formState.isSubmitting || credTest.testing) && <Loader2 className="animate-spin" />}
                  {credTest.testing ? 'Testing...' : 'Add'}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={handleCredTest} disabled={credTest.testing}>
                  Test
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => { setAddingCred(false); credForm.reset(); credTest.resetResult() }}>
                  Cancel
                </Button>
              </div>
            </form>
          </Form>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="h-7 w-full text-xs"
            onClick={() => setAddingCred(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Token
          </Button>
        )}
      </div>

      {/* Delete credential confirmation */}
      <AlertDialog open={Boolean(credDeleteTarget)} onOpenChange={(v) => !v && setCredDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Delete user "{credDeleteTarget?.name}"? Their keychain password will also be removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => credDeleteTarget && handleDeleteCredential(credDeleteTarget)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
