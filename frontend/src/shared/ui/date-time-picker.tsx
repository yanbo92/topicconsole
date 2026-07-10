import { useMemo, useState } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Clock3 } from 'lucide-react'

import { useI18n } from '@/shared/lib/i18n'
import { cn } from '@/shared/lib/utils'
import { Button } from '@/shared/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/shared/ui/popover'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select'

interface DateTimePickerProps {
  value: string
  onChange: (value: string) => void
  className?: string
  ariaLabel?: string
  disabled?: boolean
}

const HOURS = Array.from({ length: 24 }, (_, value) => pad(value))
const MINUTES_AND_SECONDS = Array.from({ length: 60 }, (_, value) => pad(value))

export function DateTimePicker({
  value,
  onChange,
  className,
  ariaLabel,
  disabled,
}: DateTimePickerProps) {
  const { locale, t } = useI18n()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(() => parseLocalDateTime(value) ?? new Date())
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(draft))

  const weekdays = useMemo(() => {
    const formatter = new Intl.DateTimeFormat(locale, { weekday: 'narrow' })
    return Array.from({ length: 7 }, (_, index) => formatter.format(new Date(2024, 0, 7 + index)))
  }, [locale])
  const monthLabel = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long' }).format(viewMonth)
  const timeZoneLabel = formatSystemTimeZone(draft)
  const dateLabelFormatter = useMemo(
    () => new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'long', day: 'numeric' }),
    [locale],
  )
  const days = calendarDays(viewMonth)

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const nextDraft = parseLocalDateTime(value) ?? new Date()
      setDraft(nextDraft)
      setViewMonth(startOfMonth(nextDraft))
    }
    setOpen(nextOpen)
  }

  const selectDay = (day: number) => {
    setDraft(new Date(
      viewMonth.getFullYear(),
      viewMonth.getMonth(),
      day,
      draft.getHours(),
      draft.getMinutes(),
      draft.getSeconds(),
    ))
  }

  const setTimePart = (part: 'hour' | 'minute' | 'second', nextValue: string) => {
    const next = new Date(draft)
    if (part === 'hour') next.setHours(Number(nextValue))
    if (part === 'minute') next.setMinutes(Number(nextValue))
    if (part === 'second') next.setSeconds(Number(nextValue))
    setDraft(next)
  }

  const useCurrentTime = () => {
    const now = new Date()
    setDraft(now)
    setViewMonth(startOfMonth(now))
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          aria-label={ariaLabel ?? t('Select date and time')}
          className={cn(
            'w-full justify-start gap-2 px-2 font-mono font-normal',
            !value && 'text-muted-foreground',
            className,
          )}
        >
          <CalendarDays className="shrink-0 text-muted-foreground" />
          <span className="min-w-0 truncate">{formatDisplayValue(value)}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-72 p-3">
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label={t('Previous month')}
            onClick={() => setViewMonth(addMonths(viewMonth, -1))}
          >
            <ChevronLeft />
          </Button>
          <span className="text-sm font-medium">{monthLabel}</span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            aria-label={t('Next month')}
            onClick={() => setViewMonth(addMonths(viewMonth, 1))}
          >
            <ChevronRight />
          </Button>
        </div>

        <div className="mt-2 grid grid-cols-7 gap-1 text-center">
          {weekdays.map((weekday, index) => (
            <span key={`${weekday}-${index}`} className="py-1 text-[10px] text-muted-foreground">
              {weekday}
            </span>
          ))}
          {days.map((day, index) => day === null ? (
            <span key={`empty-${index}`} />
          ) : (
            <button
              key={day}
              type="button"
              aria-label={dateLabelFormatter.format(new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day))}
              onClick={() => selectDay(day)}
              className={cn(
                'h-7 rounded text-xs hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                isSelectedDay(draft, viewMonth, day) && 'bg-primary text-primary-foreground hover:bg-primary/90',
                isToday(viewMonth, day) && !isSelectedDay(draft, viewMonth, day) && 'border border-primary/50',
              )}
            >
              {day}
            </button>
          ))}
        </div>

        <div className="mt-3 border-t pt-3">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground">
            <span>{t('Local time')}</span>
            <span className="max-w-[12rem] truncate font-mono" title={timeZoneLabel}>{timeZoneLabel}</span>
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <Clock3 className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            <TimeSelect value={pad(draft.getHours())} values={HOURS} onChange={(next) => setTimePart('hour', next)} />
            <span className="text-muted-foreground">:</span>
            <TimeSelect value={pad(draft.getMinutes())} values={MINUTES_AND_SECONDS} onChange={(next) => setTimePart('minute', next)} />
            <span className="text-muted-foreground">:</span>
            <TimeSelect value={pad(draft.getSeconds())} values={MINUTES_AND_SECONDS} onChange={(next) => setTimePart('second', next)} />
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between border-t pt-3">
          <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={() => { onChange(''); setOpen(false) }}>
            {t('Clear')}
          </Button>
          <div className="flex gap-1.5">
            <Button type="button" variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={useCurrentTime}>
              {t('Now')}
            </Button>
            <Button type="button" size="sm" className="h-7 px-2 text-xs" onClick={() => { onChange(formatLocalDateTime(draft)); setOpen(false) }}>
              {t('Done')}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function TimeSelect({ value, values, onChange }: { value: string; values: string[]; onChange: (value: string) => void }) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-7 w-[3.75rem] px-2 font-mono text-xs">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-60 min-w-[3.75rem]">
        {values.map((option) => (
          <SelectItem key={option} value={option} className="pl-7 font-mono text-xs">
            {option}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function parseLocalDateTime(value: string): Date | null {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/)
  if (!match) return null
  const [, year, month, day, hour, minute, second = '0'] = match
  const parsed = new Date(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second))
  return parsed.getFullYear() === Number(year) &&
    parsed.getMonth() === Number(month) - 1 &&
    parsed.getDate() === Number(day) &&
    parsed.getHours() === Number(hour) &&
    parsed.getMinutes() === Number(minute) &&
    parsed.getSeconds() === Number(second)
    ? parsed
    : null
}

function formatLocalDateTime(value: Date): string {
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}T${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}`
}

function formatDisplayValue(value: string): string {
  const parsed = parseLocalDateTime(value)
  return parsed ? formatLocalDateTime(parsed).replace('T', ' ') : 'YYYY-MM-DD HH:mm:ss'
}

function calendarDays(month: Date): Array<number | null> {
  const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay()
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  return Array.from({ length: 42 }, (_, index) => {
    const day = index - firstWeekday + 1
    return day > 0 && day <= daysInMonth ? day : null
  })
}

function startOfMonth(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), 1)
}

function addMonths(value: Date, amount: number): Date {
  return new Date(value.getFullYear(), value.getMonth() + amount, 1)
}

function isSelectedDay(selected: Date, month: Date, day: number): boolean {
  return selected.getFullYear() === month.getFullYear() && selected.getMonth() === month.getMonth() && selected.getDate() === day
}

function isToday(month: Date, day: number): boolean {
  const today = new Date()
  return today.getFullYear() === month.getFullYear() && today.getMonth() === month.getMonth() && today.getDate() === day
}

function formatSystemTimeZone(value: Date): string {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const offsetMinutes = -value.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const absoluteOffset = Math.abs(offsetMinutes)
  const offset = `UTC${sign}${pad(Math.floor(absoluteOffset / 60))}:${pad(absoluteOffset % 60)}`
  return timeZone ? `${timeZone} · ${offset}` : offset
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}
