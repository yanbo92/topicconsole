import { useEffect } from 'react'
import { Languages, Settings, Sun, Moon } from 'lucide-react'
import { IconButton } from '@/shared/ui/icon-button'
import { Separator } from '@/shared/ui/separator'
import { APP_NAME } from '@/shared/config'
import { ProfileSwitcher } from '@features/profile-switcher'
import { useTheme } from '@shared/lib/useTheme'
import { useI18n } from '@/shared/lib/i18n'

interface Props {
  onSettingsClick?: () => void
}

export function ProfileBar({ onSettingsClick }: Props) {
  const { theme, toggle } = useTheme()
  const { locale, toggleLocale, t } = useI18n()

  // Cmd/Ctrl+, → settings
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault()
        onSettingsClick?.()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onSettingsClick])

  return (
    <header className="flex h-10 items-center border-b border-border px-3 gap-2">
      <span className="text-xs font-semibold tracking-widest text-muted-foreground uppercase select-none">
        {APP_NAME}
      </span>
      <Separator orientation="vertical" className="h-4" />
      <ProfileSwitcher />
      <div className="flex-1" />
      <IconButton
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        onClick={toggleLocale}
        tooltip={locale === 'zh-CN' ? t('Switch to English') : t('Switch to Chinese')}
      >
        <Languages className="h-4 w-4" />
      </IconButton>
      <IconButton
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        onClick={toggle}
        tooltip={theme === 'dark' ? t('Switch to light theme') : t('Switch to dark theme')}
      >
        {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </IconButton>
      <IconButton
        variant="ghost"
        size="icon"
        className="h-7 w-7"
        onClick={onSettingsClick}
        tooltip={t('Settings (⌘,)')}
      >
        <Settings className="h-4 w-4" />
      </IconButton>
    </header>
  )
}
