export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getTodayKey(): string {
  return toLocalDateKey(new Date())
}

export function parseLocalDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0)
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseLocalDateKey(dateKey)
  date.setDate(date.getDate() + delta)
  return toLocalDateKey(date)
}

export function getDayOfWeek(dateKey: string): number {
  return parseLocalDateKey(dateKey).getDay()
}

export function compareDateKeys(a: string, b: string): number {
  if (a === b) return 0
  return a < b ? -1 : 1
}

export function getDateRange(startKey: string, endKey: string, maxDays = 366): string[] {
  if (!startKey || !endKey || compareDateKeys(startKey, endKey) > 0) {
    return []
  }
  const result: string[] = []
  let current = startKey
  while (compareDateKeys(current, endKey) <= 0 && result.length < maxDays) {
    result.push(current)
    current = addDays(current, 1)
  }
  return result
}

export function formatShortDate(dateKey: string): string {
  const date = parseLocalDateKey(dateKey)
  return new Intl.DateTimeFormat('es', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(date)
}

export function formatDayNumber(dateKey: string): string {
  const parts = dateKey.split('-')
  return String(Number(parts[2] || '1'))
}

export function formatMonthShort(dateKey: string): string {
  const date = parseLocalDateKey(dateKey)
  return new Intl.DateTimeFormat('es', { month: 'short' }).format(date)
}

export function formatDateTimeShort(iso: string): string {
  const date = new Date(iso)
  return new Intl.DateTimeFormat('es', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function isEveningNow(): boolean {
  return new Date().getHours() >= 19
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}
