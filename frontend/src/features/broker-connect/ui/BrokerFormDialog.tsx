import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2 } from 'lucide-react'

import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'
import { Form } from '@/shared/ui/form'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs'
import { useI18n } from '@/shared/lib/i18n'

import {
  AddProfileCredential,
  CreateProfile,
  SetNamedCredentialAdminPassword,
  SetNamedCredentialPassword,
  SetSchemaRegistryPassword,
  SwitchProfile,
  SwitchProfileCredential,
  TestConnectionDirect,
  TestProfileConnectionWithOverrides,
  UpdateProfile,
  type profile as profileModel,
} from '@shared/api'
import { emptyProfile, useProfileStore, type NamedCredential, type Profile } from '@entities/profile'

import { buildSchema, buildTestParams, type FormValues } from '../lib/schemas'
import { useConnectionTest } from '../lib/use-connection-test'
import { ConnectionFields } from './ConnectionFields'
import { InitialCredentialFields } from './InitialCredentialFields'
import { UsersTab } from './UsersTab'

interface Props {
  profile?: Profile
  open: boolean
  onOpenChange: (v: boolean) => void
}

function serviceURLFor(profile?: Profile) {
  return profile?.pulsar?.serviceURL ?? profile?.addresses[0] ?? 'pulsar://localhost:6650'
}

function adminURLFor(profile?: Profile) {
  return profile?.pulsar?.adminURL ?? 'http://localhost:18081'
}

export function BrokerFormDialog({ profile, open, onOpenChange }: Props) {
  const { t } = useI18n()
  const isEdit = Boolean(profile)
  const [autoTesting, setAutoTesting] = useState(false)
  const editTest = useConnectionTest()
  const addTest = useConnectionTest()
  const { upsertProfile, profiles, activeProfileId, setActiveProfileId } = useProfileStore()

  const form = useForm<FormValues>({
    resolver: zodResolver(buildSchema(isEdit)),
    defaultValues: {
      name: profile?.name ?? '',
      serviceURL: serviceURLFor(profile),
      adminURL: adminURLFor(profile),
      tlsEnabled: profile?.tls.enabled ?? false,
      tlsCaCertPath: profile?.tls.caCertPath ?? '',
      tlsClientCertPath: profile?.tls.clientCertPath ?? '',
      tlsClientKeyPath: profile?.tls.clientKeyPath ?? '',
      tlsInsecureSkipVerify: profile?.tls.insecureSkipVerify ?? false,
      srUrl: profile?.schemaRegistry?.url ?? '',
      srUsername: profile?.schemaRegistry?.username ?? '',
      srPassword: '',
      initialCredName: '',
      initialCredMechanism: 'NONE',
      initialCredPassword: '',
      initialAdminAuthMode: 'SAME',
      initialAdminCredPassword: '',
    },
  })
  const { reset } = form
  const { resetResult: resetEditTestResult } = editTest
  const { resetResult: resetAddTestResult } = addTest

  useEffect(() => {
    if (!open) return
    reset({
      name: profile?.name ?? '',
      serviceURL: serviceURLFor(profile),
      adminURL: adminURLFor(profile),
      tlsEnabled: profile?.tls.enabled ?? false,
      tlsCaCertPath: profile?.tls.caCertPath ?? '',
      tlsClientCertPath: profile?.tls.clientCertPath ?? '',
      tlsClientKeyPath: profile?.tls.clientKeyPath ?? '',
      tlsInsecureSkipVerify: profile?.tls.insecureSkipVerify ?? false,
      srUrl: profile?.schemaRegistry?.url ?? '',
      srUsername: profile?.schemaRegistry?.username ?? '',
      srPassword: '',
      initialCredName: '',
      initialCredMechanism: 'NONE',
      initialCredPassword: '',
      initialAdminAuthMode: 'SAME',
      initialAdminCredPassword: '',
    })
    resetEditTestResult()
    resetAddTestResult()
    setAutoTesting(false)
  }, [open, profile, reset, resetEditTestResult, resetAddTestResult])

  const onSubmit = async (values: FormValues) => {
    if (!isEdit) {
      setAutoTesting(true)
      const params = buildTestParams(values)
      const ok = await addTest.runTest(() =>
        TestConnectionDirect(
          params.addresses,
          params.adminURL,
          params.tls,
          params.sasl,
          params.password,
          params.adminAuthMode,
          params.adminSASL,
          params.adminPassword,
        ),
      )
      setAutoTesting(false)
      if (!ok) return
    }

    const base = emptyProfile()
    const serviceURL = values.serviceURL.trim()
    const adminURL = values.adminURL.trim()
    const profileData: Profile = {
      ...base,
      id: profile?.id ?? '',
      name: values.name,
      addresses: serviceURL ? [serviceURL] : [],
      pulsar: {
        serviceURL,
        adminURL,
      },
      tls: {
        enabled: values.tlsEnabled,
        insecureSkipVerify: values.tlsInsecureSkipVerify,
        caCertPath: values.tlsCaCertPath,
        clientCertPath: values.tlsClientCertPath,
        clientKeyPath: values.tlsClientKeyPath,
      },
      schemaRegistry: {
        url: values.srUrl.trim(),
        username: values.srUsername,
      },
      credentials: profile?.credentials ?? [],
      activeCredentialID: profile?.activeCredentialID,
      topicGroups: profile?.topicGroups ?? [],
      pinnedTopics: profile?.pinnedTopics ?? [],
    }

    try {
      let savedProfile: Profile
      if (isEdit) {
        await UpdateProfile(profileData as unknown as profileModel.Profile)
        savedProfile = profileData
      } else {
        savedProfile = await CreateProfile(profileData as unknown as profileModel.Profile) as unknown as Profile
      }

      if (values.srPassword) {
        await SetSchemaRegistryPassword(savedProfile.id, values.srPassword)
      }

      if (!isEdit && values.initialCredMechanism !== 'NONE' && values.initialCredName.trim()) {
        const newCred = await AddProfileCredential(savedProfile.id, {
          id: '',
          name: values.initialCredName.trim(),
          sasl: {
            mechanism: 'OAUTHBEARER',
            username: '',
            oauthTokenURL: '',
            oauthClientID: '',
            oauthScopes: [],
            oauthExtensions: {},
          },
          adminAuthMode: values.initialAdminAuthMode,
          adminSASL: values.initialAdminAuthMode === 'OAUTHBEARER'
            ? {
                mechanism: 'OAUTHBEARER',
                username: '',
                oauthTokenURL: '',
                oauthClientID: '',
                oauthScopes: [],
                oauthExtensions: {},
              }
            : {
                mechanism: '',
                username: '',
                oauthTokenURL: '',
                oauthClientID: '',
                oauthScopes: [],
              },
        } as unknown as profileModel.NamedCredential) as unknown as NamedCredential

        if (values.initialCredPassword) {
          await SetNamedCredentialPassword(savedProfile.id, newCred.id, values.initialCredPassword)
        }
        if (values.initialAdminAuthMode === 'OAUTHBEARER' && values.initialAdminCredPassword) {
          await SetNamedCredentialAdminPassword(savedProfile.id, newCred.id, values.initialAdminCredPassword)
        }

        await SwitchProfileCredential(savedProfile.id, newCred.id)
        savedProfile = { ...savedProfile, credentials: [newCred], activeCredentialID: newCred.id }
      }

      upsertProfile(savedProfile)
      if (!activeProfileId) {
        await SwitchProfile(savedProfile.id)
        setActiveProfileId(savedProfile.id)
      }

      onOpenChange(false)
    } catch (err) {
      form.setError('root', { message: String(err) })
    }
  }

  const handleTest = async () => {
    if (!profile) return
    form.clearErrors('root')
    const values = form.getValues()
    const params = buildTestParams(values)
    if (params.addresses.length === 0) return
    await editTest.runTest(() =>
      TestProfileConnectionWithOverrides(
        profile.id,
        params.addresses,
        params.adminURL,
        params.tls,
      ),
    )
  }

  const handleTestDirect = async () => {
    form.clearErrors('root')
    const values = form.getValues()
    const params = buildTestParams(values)
    if (params.addresses.length === 0) return
    await addTest.runTest(() =>
      TestConnectionDirect(
        params.addresses,
        params.adminURL,
        params.tls,
        params.sasl,
        params.password,
        params.adminAuthMode,
        params.adminSASL,
        params.adminPassword,
      ),
    )
  }

  const storeProfile = profiles.find((p) => p.id === profile?.id)
  const credentials = storeProfile?.credentials ?? profile?.credentials ?? []
  const activeCredentialID = storeProfile?.activeCredentialID ?? profile?.activeCredentialID
  const renderFeedback = (testResult: string | null) => (
    (testResult || form.formState.errors.root) && (
      <div className="mt-3 shrink-0 space-y-1" aria-live="polite">
        {testResult && (
          <p className={`text-xs ${testResult === 'Connection successful' ? 'text-green-600' : 'text-destructive'}`}>
            {testResult === 'Connection successful' ? t('Connection successful') : testResult}
          </p>
        )}
        {form.formState.errors.root && (
          <p className="text-xs text-destructive">{form.formState.errors.root.message}</p>
        )}
      </div>
    )
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl flex flex-col overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle>{isEdit ? t('Edit Config') : t('Add Config')}</DialogTitle>
        </DialogHeader>

        {isEdit ? (
          <Tabs defaultValue="connection" className="flex flex-col flex-1 min-h-0">
            <TabsList className="w-full shrink-0">
              <TabsTrigger value="connection" className="flex-1">{t('Connection')}</TabsTrigger>
              <TabsTrigger value="users" className="flex-1">
                {t('Users')} {credentials.length > 0 && <span className="ml-1 text-xs text-muted-foreground">({credentials.length})</span>}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="connection" className="mt-4 flex min-h-0 flex-1 flex-col">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
                  <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
                    <ConnectionFields form={form} />
                  </div>
                  {renderFeedback(editTest.testResult)}
                  <DialogFooter className="mt-4 shrink-0 border-t pt-4">
                    <Button type="button" variant="outline" onClick={handleTest} disabled={editTest.testing}>
                      {editTest.testing ? (
                        <>
                          <Loader2 className="animate-spin" />
                          {t('Testing...')}
                        </>
                      ) : (
                        t('Test')
                      )}
                    </Button>
                    <Button type="submit" disabled={form.formState.isSubmitting}>
                      {form.formState.isSubmitting ? (
                        <>
                          <Loader2 className="animate-spin" />
                          {t('Saving...')}
                        </>
                      ) : (
                        t('Save')
                      )}
                    </Button>
                  </DialogFooter>
                </form>
              </Form>
            </TabsContent>

            <TabsContent value="users" className="mt-4 flex-1 min-h-0 overflow-y-auto px-1">
              {storeProfile && (
                <UsersTab
                  profile={storeProfile}
                  credentials={credentials}
                  activeCredentialID={activeCredentialID}
                />
              )}
            </TabsContent>
          </Tabs>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
              <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto px-1">
                <ConnectionFields form={form} />
                <InitialCredentialFields form={form} />
              </div>
              {renderFeedback(addTest.testResult)}
              <DialogFooter className="mt-4 shrink-0 border-t pt-4">
                <Button type="button" variant="outline" onClick={handleTestDirect} disabled={addTest.testing || autoTesting}>
                  {addTest.testing ? (
                    <>
                      <Loader2 className="animate-spin" />
                      {t('Testing...')}
                    </>
                  ) : (
                    t('Test')
                  )}
                </Button>
                <Button type="submit" disabled={form.formState.isSubmitting || autoTesting}>
                  {autoTesting || form.formState.isSubmitting ? (
                    <>
                      <Loader2 className="animate-spin" />
                      {autoTesting ? t('Testing...') : t('Saving...')}
                    </>
                  ) : (
                    t('Add Config')
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        )}
      </DialogContent>
    </Dialog>
  )
}
