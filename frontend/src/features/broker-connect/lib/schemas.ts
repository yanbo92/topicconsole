import { z } from 'zod'
import { type profile } from '@shared/api'

export const baseSchema = z.object({
  name: z.string().min(1, 'Required'),
  serviceURL: z.string().min(1, 'Required'),
  adminURL: z.string().min(1, 'Required'),
  tenant: z.string().min(1, 'Required'),
  namespace: z.string().min(1, 'Required'),
  tlsEnabled: z.boolean(),
  tlsCaCertPath: z.string(),
  tlsClientCertPath: z.string(),
  tlsClientKeyPath: z.string(),
  tlsInsecureSkipVerify: z.boolean(),
  srUrl: z.string(),
  srUsername: z.string(),
  srPassword: z.string(),
  // Initial user fields (add mode only)
  initialCredName: z.string(),
  initialCredMechanism: z.string(),
  initialCredPassword: z.string(),
  initialAdminAuthMode: z.string(),
  initialAdminCredPassword: z.string(),
})

export function buildSchema(isEdit: boolean) {
  if (isEdit) return baseSchema
  return baseSchema.superRefine((data, ctx) => {
    if (data.initialCredMechanism === 'NONE') return
    if (!data.initialCredName.trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Required', path: ['initialCredName'] })
    }
    const isOAuth = data.initialCredMechanism === 'OAUTHBEARER'
    if (!isOAuth) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Unsupported auth mode', path: ['initialCredMechanism'] })
    }
    if (!data.initialCredPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Required', path: ['initialCredPassword'] })
    }
    if (data.initialAdminAuthMode === 'OAUTHBEARER' && !data.initialAdminCredPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Required', path: ['initialAdminCredPassword'] })
    }
  })
}

export type FormValues = z.infer<typeof baseSchema>

export const credSchema = z.object({
  credName: z.string().min(1, 'Required'),
  credMechanism: z.string(),
  credPassword: z.string().min(1, 'Required'),
  credAdminAuthMode: z.string(),
  credAdminPassword: z.string(),
}).superRefine((data, ctx) => {
  if (data.credAdminAuthMode === 'OAUTHBEARER' && !data.credAdminPassword) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Required', path: ['credAdminPassword'] })
  }
})

export type CredFormValues = z.infer<typeof credSchema>

export function buildTestParams(values: {
  serviceURL: string
  tlsEnabled: boolean
  tlsCaCertPath: string
  tlsClientCertPath: string
  tlsClientKeyPath: string
  tlsInsecureSkipVerify: boolean
  adminURL: string
  tenant: string
  namespace: string
  initialCredMechanism: string
  initialCredPassword: string
  initialAdminAuthMode: string
  initialAdminCredPassword: string
}) {
  const addresses = [values.serviceURL.trim()].filter(Boolean)
  const mechanism = values.initialCredMechanism
  const tls = { enabled: values.tlsEnabled, insecureSkipVerify: values.tlsInsecureSkipVerify, caCertPath: values.tlsCaCertPath, clientCertPath: values.tlsClientCertPath, clientKeyPath: values.tlsClientKeyPath } as unknown as profile.TLSConfig
  if (mechanism === 'NONE') {
    const sasl = { mechanism: '', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [] } as unknown as profile.SASLConfig
    const adminSASL = { mechanism: '', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [] } as unknown as profile.SASLConfig
    return { addresses, adminURL: values.adminURL.trim(), tenant: values.tenant.trim(), namespace: values.namespace.trim(), tls, sasl, password: '', adminAuthMode: 'NONE', adminSASL, adminPassword: '' }
  }
  const sasl = { mechanism: 'OAUTHBEARER', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [], oauthExtensions: {} } as unknown as profile.SASLConfig
  const adminSASL = values.initialAdminAuthMode === 'OAUTHBEARER'
    ? { mechanism: 'OAUTHBEARER', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [], oauthExtensions: {} } as unknown as profile.SASLConfig
    : { mechanism: '', username: '', oauthTokenURL: '', oauthClientID: '', oauthScopes: [] } as unknown as profile.SASLConfig
  return {
    addresses,
    adminURL: values.adminURL.trim(),
    tenant: values.tenant.trim(),
    namespace: values.namespace.trim(),
    tls,
    sasl,
    password: values.initialCredPassword,
    adminAuthMode: values.initialAdminAuthMode,
    adminSASL,
    adminPassword: values.initialAdminCredPassword,
  }
}
