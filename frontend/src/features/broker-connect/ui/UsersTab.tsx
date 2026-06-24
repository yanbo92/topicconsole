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
  AddProfileCredential,
  DeleteProfileCredential,
  SetNamedCredentialAdminPassword,
  SetNamedCredentialPassword,
  SwitchProfileCredential,
  TestConnectionDirect,
  type profile as profileModel,
} from '@shared/api'
import { useProfileStore, type NamedCredential, type Profile } from '@entities/profile'
import { useI18n } from '@/shared/lib/i18n'
import { credSchema, credentialDisplayName, type CredFormValues } from '../lib/schemas'
import { useConnectionTest } from '../lib/use-connection-test'

interface UsersTabProps {
  profile: Profile
  credentials: NamedCredential[]
  activeCredentialID?: string
}

export function UsersTab({ profile, credentials, activeCredentialID }: UsersTabProps) {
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
    if (!updatePassword && !(cred?.adminAuthMode === 'TOKEN' && updateAdminPassword)) return
    setUpdateSaving(true)
    try {
      if (updatePassword) {
        await SetNamedCredentialPassword(profile.id, credId, updatePassword)
      }
      if (cred?.adminAuthMode === 'TOKEN' && updateAdminPassword) {
        await SetNamedCredentialAdminPassword(profile.id, credId, updateAdminPassword)
      }
      if (activeCredentialID === credId) {
        await SwitchProfileCredential(profile.id, credId)
      }
      const currentProfile = profiles.find((p) => p.id === profile.id)
      if (currentProfile) {
        upsertProfile({
          ...currentProfile,
          credentials: (currentProfile.credentials ?? []).map((c) => {
            if (c.id !== credId) return c
            return {
              ...c,
              token: updatePassword || c.token,
              adminToken: c.adminAuthMode === 'TOKEN' ? updateAdminPassword || c.adminToken : c.adminToken,
            }
          }),
        })
      }
      setUpdatingCredId(null)
      setUpdatePassword('')
      setUpdateAdminPassword('')
    } finally {
      setUpdateSaving(false)
    }
  }

  const credForm = useForm<CredFormValues>({
    resolver: zodResolver(credSchema),
    defaultValues: {
      credName: '',
      credMechanism: 'TOKEN',
      credPassword: '',
      credAdminAuthMode: 'SAME',
      credAdminPassword: '',
    },
  })

  const auth = { mode: 'TOKEN' } as unknown as profileModel.AuthConfig
  const adminAuth = (mode: string) => (
    mode === 'TOKEN' ? { mode: 'TOKEN' } : { mode: 'NONE' }
  ) as unknown as profileModel.AuthConfig

  const currentAdminURL = profile.pulsar?.adminURL ?? 'http://localhost:18081'
  const currentServiceURL = profile.pulsar?.serviceURL ?? 'pulsar://localhost:6650'

  const handleCredTest = async () => {
    const values = credForm.getValues()
    await credTest.runTest(() =>
      TestConnectionDirect(
        currentServiceURL,
        currentAdminURL,
        profile.tls as unknown as profileModel.TLSConfig,
        auth,
        values.credPassword,
        values.credAdminAuthMode,
        adminAuth(values.credAdminAuthMode),
        values.credAdminPassword,
      ),
    )
  }

  const handleAddCredential = async (values: CredFormValues) => {
    const ok = await credTest.runTest(() =>
      TestConnectionDirect(
        currentServiceURL,
        currentAdminURL,
        profile.tls as unknown as profileModel.TLSConfig,
        auth,
        values.credPassword,
        values.credAdminAuthMode,
        adminAuth(values.credAdminAuthMode),
        values.credAdminPassword,
      ),
    )
    if (!ok) return

    try {
      const newCred = await AddProfileCredential(profile.id, {
        id: '',
        name: credentialDisplayName(values.credName, credentials.map((c) => c.name)),
        auth,
        token: values.credPassword,
        adminAuthMode: values.credAdminAuthMode,
        adminAuth: adminAuth(values.credAdminAuthMode),
        adminToken: values.credAdminAuthMode === 'TOKEN' ? values.credAdminPassword : '',
      } as unknown as profileModel.NamedCredential) as unknown as NamedCredential

      const currentProfile = profiles.find((p) => p.id === profile.id)
      if (currentProfile) {
        upsertProfile({ ...currentProfile, credentials: [...(currentProfile.credentials ?? []), newCred] })
      }

      credForm.reset()
      setAddingCred(false)
      credTest.resetResult()
    } catch (err) {
      credForm.setError('root', { message: String(err) })
    }
  }

  const handleDeleteCredential = async (cred: NamedCredential) => {
    await DeleteProfileCredential(profile.id, cred.id)
    const currentProfile = profiles.find((p) => p.id === profile.id)
    if (currentProfile) {
      upsertProfile({
        ...currentProfile,
        credentials: (currentProfile.credentials ?? []).filter((c) => c.id !== cred.id),
      })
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
                <p className="text-xs text-muted-foreground">{cred.auth.mode || 'NONE'}</p>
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
                    onKeyDown={(e) => e.key === 'Enter' && void handleUpdatePassword(cred.id)}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    disabled={updateSaving || (!updatePassword && !(cred.adminAuthMode === 'TOKEN' && updateAdminPassword))}
                    onClick={() => void handleUpdatePassword(cred.id)}
                  >
                    {updateSaving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setUpdatingCredId(null)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>

                {cred.adminAuthMode === 'TOKEN' && (
                  <div className="flex items-center gap-2">
                    <Input
                      type="password"
                      placeholder={t('New admin token')}
                      className="h-7 text-xs flex-1"
                      value={updateAdminPassword}
                      onChange={(e) => setUpdateAdminPassword(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && void handleUpdatePassword(cred.id)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {!addingCred ? (
          <Button variant="ghost" size="sm" className="h-8 gap-1" onClick={() => setAddingCred(true)}>
            <Plus className="h-3.5 w-3.5" />
            {t('Add token')}
          </Button>
        ) : (
          <Form {...credForm}>
            <form onSubmit={credForm.handleSubmit(handleAddCredential)} className="space-y-3 rounded-md border border-border p-3">
              <FormField
                control={credForm.control}
                name="credName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('Token name (optional)')}</FormLabel>
                    <FormControl>
                      <Input className="h-8" placeholder="Default" {...field} />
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
                    <FormLabel>Bearer Token</FormLabel>
                    <FormControl>
                      <Input type="password" className="h-8" {...field} />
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
                    <FormLabel>{t('Admin auth')}</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className="h-8">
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

              {credForm.watch('credAdminAuthMode') === 'TOKEN' && (
                <FormField
                  control={credForm.control}
                  name="credAdminPassword"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Admin Bearer Token</FormLabel>
                      <FormControl>
                        <Input type="password" className="h-8" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              )}

              {credForm.formState.errors.root && (
                <p className="text-xs text-destructive">{credForm.formState.errors.root.message}</p>
              )}

              <div className="flex items-center justify-between gap-2">
                <Button type="button" variant="outline" size="sm" onClick={handleCredTest} disabled={credTest.testing}>
                  {credTest.testing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Test'}
                </Button>
                <div className="flex gap-2">
                  <Button type="button" variant="ghost" size="sm" onClick={() => setAddingCred(false)}>
                    Cancel
                  </Button>
                  <Button type="submit" size="sm" disabled={credForm.formState.isSubmitting}>
                    {credForm.formState.isSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Save'}
                  </Button>
                </div>
              </div>
            </form>
          </Form>
        )}
      </div>

      <AlertDialog open={Boolean(credDeleteTarget)} onOpenChange={(v) => !v && setCredDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('Delete Token')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('Delete token "')}
              {credDeleteTarget?.name}
              {t('"? Its stored tokens will also be removed.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => credDeleteTarget && void handleDeleteCredential(credDeleteTarget)}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
