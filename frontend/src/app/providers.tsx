import { ReactNode } from 'react'
import { Toaster } from '@/shared/ui/sonner'
import { TooltipProvider } from '@/shared/ui/tooltip'
import { I18nProvider } from '@/shared/lib/i18n'
import { useUpdateChecker } from '@features/update-checker'

interface ProvidersProps {
  children: ReactNode
}

export function Providers({ children }: ProvidersProps) {
  useUpdateChecker()

  return (
    <I18nProvider>
      <TooltipProvider delayDuration={300}>
        {children}
        <Toaster />
      </TooltipProvider>
    </I18nProvider>
  )
}
