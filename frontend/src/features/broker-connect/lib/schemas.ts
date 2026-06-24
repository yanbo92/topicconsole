import { z } from 'zod'
import { type profile } from '@shared/api'

export const baseSchema = z.object({
  name: z.string().min(1, 'Required'),
  serviceURL: z.string().min(1, 'Required'),
  adminURL: z.string().min(1, 'Required'),
  tlsEnabled: z.boolean(),
  tlsCaCertPath: z.string(),
  tlsClientCertPath: z.string(),
  tlsClientKeyPath: z.string(),
  tlsInsecureSkipVerify: z.boolean(),
  srUrl: z.string(),
  srUsername: z.string(),
  srPassword: z.string(),
  // Initial credential fields (add mode only)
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
    const isToken = data.initialCredMechanism === 'TOKEN'
    if (!isToken) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Unsupported auth mode', path: ['initialCredMechanism'] })
    }
    if (!data.initialCredPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Required', path: ['initialCredPassword'] })
    }
    if (data.initialAdminAuthMode === 'TOKEN' && !data.initialAdminCredPassword) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Required', path: ['initialAdminCredPassword'] })
    }
  })
}

export type FormValues = z.infer<typeof baseSchema>

export const credSchema = z.object({
  credName: z.string(),
  credMechanism: z.string(),
  credPassword: z.string().min(1, 'Required'),
  credAdminAuthMode: z.string(),
  credAdminPassword: z.string(),
}).superRefine((data, ctx) => {
  if (data.credAdminAuthMode === 'TOKEN' && !data.credAdminPassword) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Required', path: ['credAdminPassword'] })
  }
})

export type CredFormValues = z.infer<typeof credSchema>

export function credentialDisplayName(name: string, existingNames: string[] = []) {
  const trimmed = name.trim()
  if (trimmed) return trimmed

  const used = new Set(existingNames.map((value) => value.trim()).filter(Boolean))
  if (!used.has('Default')) return 'Default'

  for (let i = 2; ; i += 1) {
    const candidate = `Default ${i}`
    if (!used.has(candidate)) return candidate
  }
}

export function buildTestParams(values: {
  serviceURL: string
  tlsEnabled: boolean
  tlsCaCertPath: string
  tlsClientCertPath: string
  tlsClientKeyPath: string
  tlsInsecureSkipVerify: boolean
  adminURL: string
  initialCredMechanism: string
  initialCredPassword: string
  initialAdminAuthMode: string
  initialAdminCredPassword: string
}) {
  const serviceURL = values.serviceURL.trim()
  const mechanism = values.initialCredMechanism
  const tls = { enabled: values.tlsEnabled, insecureSkipVerify: values.tlsInsecureSkipVerify, caCertPath: values.tlsCaCertPath, clientCertPath: values.tlsClientCertPath, clientKeyPath: values.tlsClientKeyPath } as unknown as profile.TLSConfig
  if (mechanism === 'NONE') {
    const auth = { mode: 'NONE' } as unknown as profile.AuthConfig
    const adminAuth = { mode: 'NONE' } as unknown as profile.AuthConfig
    return { serviceURL, adminURL: values.adminURL.trim(), tls, auth, password: '', adminAuthMode: 'NONE', adminAuth, adminPassword: '' }
  }
  const auth = { mode: 'TOKEN' } as unknown as profile.AuthConfig
  const adminAuth = values.initialAdminAuthMode === 'TOKEN'
    ? { mode: 'TOKEN' } as unknown as profile.AuthConfig
    : { mode: 'NONE' } as unknown as profile.AuthConfig
  return {
    serviceURL,
    adminURL: values.adminURL.trim(),
    tls,
    auth,
    password: values.initialCredPassword,
    adminAuthMode: values.initialAdminAuthMode,
    adminAuth,
    adminPassword: values.initialAdminCredPassword,
  }
}
