// Upcoming events (src/backend/collections/Events.ts) for the server: the JSON-LD of /events and the
// "Coming up" block of the start page. Loaded the way an anonymous visitor sees them, so a
// planned event never ends up in a page.
import type { Payload } from 'payload'

import type { Event } from '../payload-types'
import { todayInVienna } from '../shared/dates'

// Published events that are still to come or still running (until "endDate"), earliest first
export async function findUpcomingEvents(payload: Payload, limit = 100): Promise<Event[]> {
  const today = todayInVienna()

  const result = await payload.find({
    collection: 'events',
    where: {
      or: [{ date: { greater_than_equal: today } }, { endDate: { greater_than_equal: today } }],
    },
    depth: 1,
    limit,
    sort: 'date',
    overrideAccess: false,
  })

  return result.docs
}
