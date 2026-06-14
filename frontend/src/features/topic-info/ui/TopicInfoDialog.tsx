import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog'

interface Props {
  profileId: string
  brokerId: string
  topic: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function TopicInfoDialog({ topic, open, onOpenChange }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            <span className="font-mono text-sm">{topic}</span>
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-3 text-sm">
          <p>
            This topic is managed through Pulsar Admin for listing, creation, deletion,
            producing, and observing.
          </p>
          <p className="text-muted-foreground">
            Kafka-only leader, ISR, consumer group lag, and mutable topic config views
            have been removed. Pulsar topic details will be added as admin metadata
            support expands.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
