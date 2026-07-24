import { ReactNode, useEffect } from 'react'
import { toast } from 'sonner'
import { Toaster } from '@/shared/ui/sonner'
import { TooltipProvider } from '@/shared/ui/tooltip'
import { EventsOn } from '@shared/api'
import { I18nProvider, useI18n } from '@/shared/lib/i18n'
import { useUpdateChecker } from '@features/update-checker'
import { useProfileStore } from '@entities/profile'

interface ProvidersProps {
  children: ReactNode
}

interface AvroSchemaResolvedEvent {
  action: string
  topic: string
  schemaPath: string
}

export function Providers({ children }: ProvidersProps) {
  useUpdateChecker()
  const loadProfiles = useProfileStore((s) => s.loadProfiles)

  // Load every profile once on startup; this also bootstraps the implicit Default
  // profile that the flat broker UI adds every broker to.
  useEffect(() => {
    loadProfiles()
  }, [loadProfiles])

  return (
    <I18nProvider>
      <TooltipProvider delayDuration={300}>
        <AvroSchemaResolvedToastBridge />
        {children}
        <Toaster />
      </TooltipProvider>
    </I18nProvider>
  )
}

function AvroSchemaResolvedToastBridge() {
  const { t } = useI18n()

  useEffect(() => {
    return EventsOn('app:avro-schema-resolved', (payload: AvroSchemaResolvedEvent) => {
      const actionLabel = avroActionLabel(payload.action, t)
      toast(t('Avro schema matched'), {
        description: `${actionLabel}: ${payload.topic}\n${payload.schemaPath}`,
      })
    })
  }, [t])

  return null
}

function avroActionLabel(action: string, t: (key: string) => string): string {
  switch (action) {
    case 'observe':
      return t('Observe')
    case 'consume':
      return t('Consume')
    case 'search':
      return t('Search')
    case 'produce':
      return t('Produce')
    default:
      return action
  }
}
