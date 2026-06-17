import { ReactNode, useEffect } from 'react'
import { Toaster } from '@/shared/ui/sonner'
import { TooltipProvider } from '@/shared/ui/tooltip'
import { I18nProvider } from '@/shared/lib/i18n'
import { useUpdateChecker } from '@features/update-checker'
import { useProfileStore } from '@entities/profile'

interface ProvidersProps {
  children: ReactNode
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
        {children}
        <Toaster />
      </TooltipProvider>
    </I18nProvider>
  )
}
