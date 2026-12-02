import { format, formatDistanceToNow, parseISO, isToday, isTomorrow, isPast, differenceInDays } from 'date-fns'
import { ru } from 'date-fns/locale'

export function formatDate(date: string | Date, pattern: string = 'dd.MM.yyyy'): string {
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    return format(d, pattern, { locale: ru })
  } catch {
    return ''
  }
}

export function formatDateTime(date: string | Date): string {
  return formatDate(date, 'dd.MM.yyyy HH:mm')
}

export function formatTime(date: string | Date): string {
  return formatDate(date, 'HH:mm')
}

export function formatRelativeTime(date: string | Date): string {
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    return formatDistanceToNow(d, { addSuffix: true, locale: ru })
  } catch {
    return ''
  }
}

export function getDaysUntil(date: string | Date): number {
  try {
    const d = typeof date === 'string' ? parseISO(date) : date
    const now = new Date()
    now.setHours(0, 0, 0, 0)
    d.setHours(0, 0, 0, 0)
    return differenceInDays(d, now)
  } catch {
    return 0
  }
}

export function isExpiringSoon(date: string | Date, days: number = 3): boolean {
  const daysLeft = getDaysUntil(date)
  return daysLeft >= 0 && daysLeft <= days
}

export function isExpired(date: string | Date): boolean {
  return isPast(new Date(date))
}

export function getExpiryStatus(date: string | Date): 'expired' | 'today' | 'soon' | 'normal' {
  if (isExpired(date)) return 'expired'
  if (isToday(new Date(date))) return 'today'
  if (isTomorrow(new Date(date)) || getDaysUntil(date) <= 3) return 'soon'
  return 'normal'
}

export function formatExpiryBadge(date: string | Date): { label: string; variant: 'expired' | 'today' | 'soon' | 'normal' } {
  const status = getExpiryStatus(date)
  const days = getDaysUntil(date)

  switch (status) {
    case 'expired':
      return { label: 'Просрочено', variant: 'expired' }
    case 'today':
      return { label: 'Истекает сегодня', variant: 'today' }
    case 'soon':
      return { label: `Истекает через ${days} дн.`, variant: 'soon' }
    default:
      return { label: `${days} дн.`, variant: 'normal' }
  }
}