// Rules of exhibitions (src/backend/collections/Exhibitions.ts) that need no database
import type { Exhibition } from '../payload-types'

// An exhibition with a fixed date that is still to come (Coming soon has none and gets no event JSON-LD)
export function hasUpcomingDate(exhibition: Exhibition, now = new Date()): boolean {
  if (!exhibition.date || (exhibition.release && exhibition.release !== 'scheduled')) {
    return false
  }

  const today = new Date(now)

  today.setHours(0, 0, 0, 0)

  return new Date(exhibition.date) >= today
}
