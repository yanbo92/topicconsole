import { Info } from 'lucide-react'

import { useI18n } from '@/shared/lib/i18n'
import { Button } from '@/shared/ui/button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'

interface Props {
  profileName: string
  topic: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TopicInfoDialog({ profileName, topic, open, onOpenChange }: Props) {
  const { t } = useI18n()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Info className="h-4 w-4 text-primary" />
            {t('Topic Info')}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-1 text-xs text-muted-foreground">
          <p>
            <span className="font-medium text-foreground/80">{profileName}</span>
            {' / '}
            <span className="font-mono break-all">{topic}</span>
          </p>
        </div>

        <div className="space-y-3 text-sm">
          <p>{t('This topic is managed through Pulsar Admin for listing, creation, deletion, producing, and observing.')}</p>
          <p className="text-muted-foreground">
            {t('Legacy leader, ISR, group lag, and mutable topic config views have been removed. Pulsar topic details will be added as admin metadata support expands.')}
          </p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {t('Close')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
