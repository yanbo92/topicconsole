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
  SwitchProfile,
  SwitchProfileCredential,
  TestConnectionDirect,
  TestProfileConnectionWithOverrides,
  UpdateProfile,
  ValidateAvroSchemaMapping,
  type profile as profileModel,
} from '@shared/api'
import { emptyProfile, useProfileStore, type AvroSchemaMapping, type NamedCredential, type Profile } from '@entities/profile'

import { buildSchema, buildTestParams, credentialDisplayName, type FormValues } from '../lib/schemas'
import { useConnectionTest } from '../lib/use-connection-test'
import { ConnectionFields } from './ConnectionFields'
import { InitialCredentialFields } from './InitialCredentialFields'
import { UsersTab } from './UsersTab'
import {
  AvroSchemasTab,
  validateAvroSchemaMappings,
  type AvroSchemaErrors,
} from './AvroSchemasTab'

interface Props {
  profile?: Profile
  open: boolean
  onOpenChange: (v: boolean) => void
}

function serviceURLFor(profile?: Profile) {
  return profile?.pulsar?.serviceURL ?? 'pulsar://localhost:6650'
}

function adminURLFor(profile?: Profile) {
  return profile?.pulsar?.adminURL ?? 'http://localhost:8080'
}

export function BrokerFormDialog({ profile, open, onOpenChange }: Props) {
  const { t } = useI18n()
  const isEdit = Boolean(profile)
  const [autoTesting, setAutoTesting] = useState(false)
  const editTest = useConnectionTest()
  const addTest = useConnectionTest()
  const { upsertProfile, profiles, activeProfileId, setActiveProfileId } = useProfileStore()
  const [avroSchemaMappings, setAvroSchemaMappings] = useState<AvroSchemaMapping[]>([])
  const [avroSchemaErrors, setAvroSchemaErrors] = useState<AvroSchemaErrors>({})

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
  const storeProfile = profiles.find((p) => p.id === profile?.id)
  const credentials = storeProfile?.credentials ?? profile?.credentials ?? []
  const activeCredentialID = storeProfile?.activeCredentialID ?? profile?.activeCredentialID
  const customTenants = storeProfile?.customTenants ?? profile?.customTenants ?? []
  const customNamespaces = storeProfile?.customNamespaces ?? profile?.customNamespaces ?? []

  useEffect(() => {
    if (!open) return
    const currentProfile = profiles.find((p) => p.id === profile?.id)
    reset({
      name: profile?.name ?? '',
      serviceURL: serviceURLFor(profile),
      adminURL: adminURLFor(profile),
      tlsEnabled: profile?.tls.enabled ?? false,
      tlsCaCertPath: profile?.tls.caCertPath ?? '',
      tlsClientCertPath: profile?.tls.clientCertPath ?? '',
      tlsClientKeyPath: profile?.tls.clientKeyPath ?? '',
      tlsInsecureSkipVerify: profile?.tls.insecureSkipVerify ?? false,
      initialCredName: '',
      initialCredMechanism: 'NONE',
      initialCredPassword: '',
      initialAdminAuthMode: 'SAME',
      initialAdminCredPassword: '',
    })
    resetEditTestResult()
    resetAddTestResult()
    setAvroSchemaMappings((currentProfile?.avroSchemas ?? profile?.avroSchemas ?? []).map((mapping) => ({ ...mapping })))
    setAvroSchemaErrors({})
    setAutoTesting(false)
  }, [open, profile, profiles, reset, resetEditTestResult, resetAddTestResult])

  const validateSchemasForSave = async () => {
    const trimmedSchemas = (avroSchemaMappings ?? []).map((mapping) => ({
      topicPattern: mapping.topicPattern.trim(),
      schemaPath: mapping.schemaPath.trim(),
    }))
    const localErrors = validateAvroSchemaMappings(trimmedSchemas, t)
    if (Object.keys(localErrors).length > 0) {
      setAvroSchemaErrors(localErrors)
      form.setError('root', { message: t('Fix schema mappings before saving') })
      return null
    }

    const backendErrors: AvroSchemaErrors = {}
    for (let index = 0; index < trimmedSchemas.length; index += 1) {
      const mapping = trimmedSchemas[index]
      try {
        await ValidateAvroSchemaMapping(profile?.id ?? '', mapping.topicPattern, mapping.schemaPath)
      } catch (err) {
        backendErrors[index] = String(err)
      }
    }
    if (Object.keys(backendErrors).length > 0) {
      setAvroSchemaErrors(backendErrors)
      form.setError('root', { message: t('Fix schema mappings before saving') })
      return null
    }

    setAvroSchemaErrors({})
    return trimmedSchemas
  }

  const onSubmit = async (values: FormValues) => {
    if (!isEdit) {
      setAutoTesting(true)
      const params = buildTestParams(values)
      const ok = await addTest.runTest(() =>
        TestConnectionDirect(
          params.serviceURL,
          params.adminURL,
          params.tls,
          params.auth,
          params.password,
          params.adminAuthMode,
          params.adminAuth,
          params.adminPassword,
        ),
      )
      setAutoTesting(false)
      if (!ok) return
    }

    const nextAvroSchemas = isEdit ? await validateSchemasForSave() : []
    if (!nextAvroSchemas) return

    const base = emptyProfile()
    const serviceURL = values.serviceURL.trim()
    const adminURL = values.adminURL.trim()
    const profileData: Profile = {
      ...base,
      id: profile?.id ?? '',
      name: values.name,
      pulsar: {
        serviceURL,
        adminURL,
      },
      auth: { mode: values.initialCredMechanism },
      tls: {
        enabled: values.tlsEnabled,
        insecureSkipVerify: values.tlsInsecureSkipVerify,
        caCertPath: values.tlsCaCertPath,
        clientCertPath: values.tlsClientCertPath,
        clientKeyPath: values.tlsClientKeyPath,
      },
      credentials,
      activeCredentialID,
      topicGroups: profile?.topicGroups ?? [],
      pinnedTopics: profile?.pinnedTopics ?? [],
      pinnedTenants: profile?.pinnedTenants ?? [],
      customTenants,
      customNamespaces,
      avroSchemas: nextAvroSchemas,
    }

    try {
      let savedProfile: Profile
      if (isEdit) {
        await UpdateProfile(profileData as unknown as profileModel.Profile)
        savedProfile = profileData
      } else {
        savedProfile = await CreateProfile(profileData as unknown as profileModel.Profile) as unknown as Profile
      }

      if (!isEdit && values.initialCredMechanism !== 'NONE') {
        const newCred = await AddProfileCredential(savedProfile.id, {
          id: '',
          name: credentialDisplayName(values.initialCredName),
          auth: { mode: 'TOKEN' },
          token: values.initialCredPassword,
          adminAuthMode: values.initialAdminAuthMode,
          adminAuth: values.initialAdminAuthMode === 'TOKEN' ? { mode: 'TOKEN' } : { mode: 'NONE' },
          adminToken: values.initialAdminAuthMode === 'TOKEN' ? values.initialAdminCredPassword : '',
        } as unknown as profileModel.NamedCredential) as unknown as NamedCredential

        await SwitchProfileCredential(savedProfile.id, newCred.id)
        savedProfile = { ...savedProfile, credentials: [newCred], activeCredentialID: newCred.id }
      }

      upsertProfile(savedProfile)
      setAvroSchemaMappings(savedProfile.avroSchemas ?? [])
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
    if (!params.serviceURL) return
    await editTest.runTest(() =>
      TestProfileConnectionWithOverrides(
        profile.id,
        params.serviceURL,
        params.adminURL,
        params.tls,
      ),
    )
  }

  const handleTestDirect = async () => {
    form.clearErrors('root')
    const values = form.getValues()
    const params = buildTestParams(values)
    if (!params.serviceURL) return
    await addTest.runTest(() =>
      TestConnectionDirect(
        params.serviceURL,
        params.adminURL,
        params.tls,
        params.auth,
        params.password,
        params.adminAuthMode,
        params.adminAuth,
        params.adminPassword,
      ),
    )
  }

  const renderFeedback = (testResult: string | null) => (
    (testResult || form.formState.errors.root) && (
      <div className="mt-3 shrink-0 space-y-1" aria-live="polite">
        {testResult && (
          <p className={`text-xs whitespace-pre-wrap break-words ${testResult === 'Connection successful' ? 'text-green-600' : 'text-destructive'}`}>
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
      <DialogContent className="max-h-[90vh] max-w-3xl flex flex-col overflow-hidden">
        <DialogHeader className="shrink-0">
          <DialogTitle>{isEdit ? t('Edit Config') : t('Add Config')}</DialogTitle>
        </DialogHeader>

        {isEdit ? (
          <Tabs defaultValue="connection" className="flex flex-col flex-1 min-h-0">
            <TabsList className="w-full shrink-0">
              <TabsTrigger value="connection" className="flex-1">{t('Connection')}</TabsTrigger>
              <TabsTrigger value="users" className="flex-1">
                {t('Tokens')} {credentials.length > 0 && <span className="ml-1 text-xs text-muted-foreground">({credentials.length})</span>}
              </TabsTrigger>
              <TabsTrigger value="schemas" className="flex-1">
                {t('Schemas')} {avroSchemaMappings && avroSchemaMappings.length > 0 && <span className="ml-1 text-xs text-muted-foreground">({avroSchemaMappings.length})</span>}
              </TabsTrigger>
            </TabsList>

            <TabsContent value="connection" className="mt-4 flex min-h-0 flex-1 flex-col">
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
                  <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto p-1">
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

            <TabsContent value="schemas" className="mt-4 flex min-h-0 flex-1 px-1">
              {storeProfile && (
                <AvroSchemasTab
                  mappings={avroSchemaMappings ?? []}
                  errors={avroSchemaErrors}
                  onChange={setAvroSchemaMappings}
                  onErrorsChange={setAvroSchemaErrors}
                  onSave={() => { void form.handleSubmit(onSubmit)() }}
                  saving={form.formState.isSubmitting}
                />
              )}
            </TabsContent>
          </Tabs>
        ) : (
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="flex min-h-0 flex-1 flex-col">
              <div className="-mx-1 min-h-0 flex-1 space-y-4 overflow-y-auto p-1">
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
