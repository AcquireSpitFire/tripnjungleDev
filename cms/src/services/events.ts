// Upcoming events (src/backend/collections/Events.ts) for the server: the JSON-LD of /events and the
// "Coming up" block of the start page. Loaded the way an anonymous visitor sees them, so a
// planned event never ends up in a page.
import type { Payload } from 'payload'

import type { Event, User } from '../payload-types'
import { todayInVienna } from '../shared/dates'

// Published events that are still to come or still running (until "endDate"), earliest first.
// from: the day that counts as today ("YYYY-MM-DD"; the browser sends the visitor's own day).
// previewUser: only the admin preview passes the account (then also planned events).
export async function findUpcomingEvents(
  payload: Payload,
  limit = 100,
  { from = todayInVienna(), previewUser = null }: { from?: string; previewUser?: User | null } = {},
): Promise<Event[]> {
  const today = from

  const result = await payload.find({
    collection: 'events',
    where: {
      or: [{ date: { greater_than_equal: today } }, { endDate: { greater_than_equal: today } }],
    },
    depth: 1,
    limit,
    sort: 'date',
    user: previewUser,
    overrideAccess: false,
  })

  return result.docs
}
