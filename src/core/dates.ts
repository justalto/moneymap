/**
 * Timezone-safe ISO calendar date (YYYY-MM-DD) helpers.
 * All range calculations operate on local calendar days to avoid UTC shift bugs.
 */

export type DateRangePreset =
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'last_3_months'
  | 'last_6_months'
  | 'this_year'
  | 'all_time'
  | 'custom'

export interface DateRange {
  start: string // YYYY-MM-DD inclusive
  end: string   // YYYY-MM-DD inclusive
  label: string
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0)
}

export function isValidISODate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const [y, m, d] = value.split('-').map(Number)
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  const dt = new Date(y, m - 1, d)
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseISODate(iso)
  dt.setDate(dt.getDate() + days)
  return toISODate(dt)
}

export function addMonthsISO(iso: string, months: number): string {
  const dt = parseISODate(iso)
  const day = dt.getDate()
  dt.setDate(1)
  dt.setMonth(dt.getMonth() + months)
  const maxDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate()
  dt.setDate(Math.min(day, maxDay))
  return toISODate(dt)
}

export function addYearsISO(iso: string, years: number): string {
  return addMonthsISO(iso, years * 12)
}

export function startOfMonthISO(iso: string): string {
  return `${iso.slice(0, 7)}-01`
}

export function endOfMonthISO(iso: string): string {
  const [y, m] = iso.slice(0, 7).split('-').map(Number)
  const lastDay = new Date(y, m, 0).getDate()
  return `${y}-${pad2(m)}-${pad2(lastDay)}`
}

export function startOfWeekISO(iso: string): string {
  const dt = parseISODate(iso)
  const day = dt.getDay() // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day
  dt.setDate(dt.getDate() + diff)
  return toISODate(dt)
}

export function endOfWeekISO(iso: string): string {
  return addDaysISO(startOfWeekISO(iso), 6)
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7) // YYYY-MM
}

export function daysBetweenISO(start: string, end: string): number {
  const a = parseISODate(start).getTime()
  const b = parseISODate(end).getTime()
  return Math.round((b - a) / 86_400_000)
}

export function isDateInRange(iso: string, range: Pick<DateRange, 'start' | 'end'>): boolean {
  return iso >= range.start && iso <= range.end
}

export function getPresetDateRange(
  preset: DateRangePreset,
  customStart?: string,
  customEnd?: string,
  referenceISO: string = todayISO(),
): DateRange {
  const ref = parseISODate(referenceISO)
  const y = ref.getFullYear()
  const m = ref.getMonth()

  switch (preset) {
    case 'this_week': {
      return {
        start: startOfWeekISO(referenceISO),
        end: endOfWeekISO(referenceISO),
        label: 'This week',
      }
    }
    case 'this_month': {
      return {
        start: startOfMonthISO(referenceISO),
        end: endOfMonthISO(referenceISO),
        label: 'This month',
      }
    }
    case 'last_month': {
      const prev = new Date(y, m - 1, 1)
      const prevISO = toISODate(prev)
      return {
        start: startOfMonthISO(prevISO),
        end: endOfMonthISO(prevISO),
        label: 'Last month',
      }
    }
    case 'last_3_months': {
      const start = toISODate(new Date(y, m - 2, 1))
      return { start, end: endOfMonthISO(referenceISO), label: 'Last 3 months' }
    }
    case 'last_6_months': {
      const start = toISODate(new Date(y, m - 5, 1))
      return { start, end: endOfMonthISO(referenceISO), label: 'Last 6 months' }
    }
    case 'this_year': {
      return {
        start: `${y}-01-01`,
        end: `${y}-12-31`,
        label: 'This year',
      }
    }
    case 'all_time': {
      return {
        start: '1970-01-01',
        end: '2099-12-31',
        label: 'All time',
      }
    }
    case 'custom': {
      const s = customStart && isValidISODate(customStart) ? customStart : startOfMonthISO(referenceISO)
      const e = customEnd && isValidISODate(customEnd) ? customEnd : endOfMonthISO(referenceISO)
      return s <= e
        ? { start: s, end: e, label: `${formatShortDate(s)} – ${formatShortDate(e)}` }
        : { start: e, end: s, label: `${formatShortDate(e)} – ${formatShortDate(s)}` }
    }
  }
}

/**
 * Returns the immediately preceding period of identical day length for comparison.
 */
export function getPreviousPeriodRange(range: DateRange): DateRange {
  const days = Math.max(1, daysBetweenISO(range.start, range.end) + 1)
  const end = addDaysISO(range.start, -1)
  const start = addDaysISO(end, -(days - 1))
  return { start, end, label: `${formatShortDate(start)} – ${formatShortDate(end)}` }
}

/**
 * Lists all YYYY-MM month keys from start through end inclusive.
 */
export function listMonthKeys(startISO: string, endISO: string): string[] {
  const keys: string[] = []
  let cursor = startOfMonthISO(startISO)
  const limit = startOfMonthISO(endISO)
  let safety = 0
  while (cursor <= limit && safety < 240) {
    keys.push(monthKey(cursor))
    cursor = addMonthsISO(cursor, 1)
    safety += 1
  }
  return keys
}

export function formatShortDate(iso: string): string {
  if (!isValidISODate(iso)) return iso
  return new Intl.DateTimeFormat(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(parseISODate(iso))
}

export function formatMonthLabel(ym: string, short = true): string {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym
  const [y, m] = ym.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, {
    month: short ? 'short' : 'long',
    year: 'numeric',
  }).format(new Date(y, m - 1, 1))
}

export function formatMonthShort(ym: string): string {
  if (!/^\d{4}-\d{2}$/.test(ym)) return ym
  const [y, m] = ym.split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    year: '2-digit',
  }).format(new Date(y, m - 1, 1))
}

/**
 * Parses common human CSV date formats (YYYY-MM-DD, DD/MM/YYYY, MM/DD/YYYY, DD-MM-YYYY)
 * into ISO YYYY-MM-DD. Returns null if unrecognized.
 */
export function parseFlexibleDate(raw: string): string | null {
  const trimmed = raw.trim()
  if (!trimmed) return null

  if (isValidISODate(trimmed)) return trimmed

  // ISO timestamp prefix
  if (/^\d{4}-\d{2}-\d{2}T/.test(trimmed)) {
    const candidate = trimmed.slice(0, 10)
    return isValidISODate(candidate) ? candidate : null
  }

  // DD/MM/YYYY or DD-MM-YYYY or MM/DD/YYYY
  const slashMatch = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed)
  if (slashMatch) {
    const a = Number(slashMatch[1])
    const b = Number(slashMatch[2])
    const y = Number(slashMatch[3])
    // Prefer DD/MM/YYYY unless second number exceeds 12
    const day = b > 12 ? b : a
    const month = b > 12 ? a : b
    const candidate = `${y}-${pad2(month)}-${pad2(day)}`
    if (isValidISODate(candidate)) return candidate
  }

  // Fallback JS parse for e.g. "12 Jan 2026"
  const parsed = new Date(trimmed)
  if (!Number.isNaN(parsed.getTime()) && parsed.getFullYear() >= 1970 && parsed.getFullYear() <= 2100) {
    return toISODate(parsed)
  }

  return null
}
