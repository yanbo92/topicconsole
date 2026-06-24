import { type UseFormReturn } from 'react-hook-form'

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form'
import { Input } from '@/shared/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select'
import { Separator } from '@/shared/ui/separator'
import { useI18n } from '@/shared/lib/i18n'

import { type FormValues } from '../lib/schemas'

interface InitialCredentialFieldsProps {
  form: UseFormReturn<FormValues>
}

export function InitialCredentialFields({ form }: InitialCredentialFieldsProps) {
  const { t } = useI18n()
  const mechanism = form.watch('initialCredMechanism')
  const adminAuthMode = form.watch('initialAdminAuthMode')
  const isNone = mechanism === 'NONE'
  const isToken = mechanism === 'TOKEN'
  const usesSeparateAdminToken = adminAuthMode === 'TOKEN'

  return (
    <>
      <Separator />
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {t('Auth')}
      </p>

      {!isNone && (
        <FormField
          control={form.control}
          name="initialCredName"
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
      )}

      <FormField
        control={form.control}
        name="initialCredMechanism"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{t('Auth Mode')}</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="NONE">{t('None (no auth)')}</SelectItem>
                <SelectItem value="TOKEN">{t('Token')}</SelectItem>
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />

      {isToken && (
        <FormField
          control={form.control}
          name="initialCredPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t('Bearer Token')}{' '}
                <span className="text-muted-foreground">{t('(stored in .pulsardesk.json)')}</span>
              </FormLabel>
              <FormControl>
                <Input type="password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}

      {isToken && (
        <FormField
          control={form.control}
          name="initialAdminAuthMode"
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
      )}

      {isToken && usesSeparateAdminToken && (
        <FormField
          control={form.control}
          name="initialAdminCredPassword"
          render={({ field }) => (
            <FormItem>
              <FormLabel>
                {t('Admin Bearer Token')}{' '}
                <span className="text-muted-foreground">{t('(stored in .pulsardesk.json)')}</span>
              </FormLabel>
              <FormControl>
                <Input type="password" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
      )}
    </>
  )
}
