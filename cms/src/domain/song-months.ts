// Songs of the month (src/backend/collections/SongPicks.ts): the month format, the address of a pick and
// the roles of its reference songs. Pure, used by the admin and the pages.
import type { SongPick } from '../payload-types'
import { todayInVienna } from '../shared/dates'

export const MONTH_RULE = 'Year and month, e.g. 2026-12.'

export function isMonth(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export const REFERENCE_ROLES = [
  { label: 'Original', value: 'original' },
  { label: 'Sample', value: 'sample' },
  { label: 'Remix', value: 'remix' },
  { label: 'Other version', value: 'version' },
  { label: 'Influence', value: 'influence' },
  { label: 'Other', value: 'other' },
] as const

// "2026-12" of today in Vienna
export function currentMonth(): string {
  return todayInVienna().slice(0, 7)
}

// A song of the month comes out on the 1st of its month ("2027-01" → "2027-01-01")
export function releaseDay(month: string): string {
  return `${month}-01`
}

// "2026-12" → "December 2026"
export function monthLabel(month: string): string {
  const [year, number] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, (number || 1) - 1, 1))

  return Number.isNaN(date.getTime())
    ? month
    : date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function pickPath(pick: Pick<SongPick, 'month'>): string {
  return `/radio/${pick.month}`
}
