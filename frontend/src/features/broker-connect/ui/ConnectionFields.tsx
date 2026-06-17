import { type UseFormReturn } from 'react-hook-form'

import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/shared/ui/form'
import { Input } from '@/shared/ui/input'

import { type FormValues } from '../lib/schemas'

interface ConnectionFieldsProps {
  form: UseFormReturn<FormValues>
}

export function ConnectionFields({ form }: ConnectionFieldsProps) {
  return (
    <>
      <FormField
        control={form.control}
        name="name"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Name</FormLabel>
            <FormControl>
              <Input placeholder="pulsar-local" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="serviceURL"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Service URL</FormLabel>
            <FormControl>
              <Input placeholder="pulsar://localhost:6650" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={form.control}
        name="adminURL"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Admin URL</FormLabel>
            <FormControl>
              <Input placeholder="http://localhost:18081" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  )
}
