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

import { type FormValues } from '../lib/schemas'

interface InitialCredentialFieldsProps {
  form: UseFormReturn<FormValues>
}

export function InitialCredentialFields({ form }: InitialCredentialFieldsProps) {
  const mechanism = form.watch('initialCredMechanism')
  const isNone = mechanism === 'NONE'
  const isToken = mechanism === 'OAUTHBEARER'

  return (
    <>
      <Separator />
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Auth
      </p>

      {!isNone && (
        <FormField
          control={form.control}
          name="initialCredName"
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
      )}

      <FormField
        control={form.control}
        name="initialCredMechanism"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Auth Mode</FormLabel>
            <Select onValueChange={field.onChange} value={field.value}>
              <FormControl>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value="NONE">None (no auth)</SelectItem>
                <SelectItem value="OAUTHBEARER">Token</SelectItem>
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
      )}
    </>
  )
}
