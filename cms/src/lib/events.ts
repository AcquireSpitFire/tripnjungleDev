// Upcoming events (src/collections/Events.ts) for the server: the JSON-LD of /events and, later,
// the "Upcoming" block of the start page. Loaded the way an anonymous visitor sees them, so a
// planned event never ends up in a page.
import type { Payload } from 'payload'

import type { Event } from '../payload-types'
import { absolute, asMedia, imageUrl } from './media-url'
import { centralEuropeanOffset } from './seo'
import { SITE_NAME } from './site-identity'

// The day as "YYYY-MM-DD" in Vienna (events are planned in local time)
export function todayInVienna(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(new Date())
}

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

// Short name of the kind for the pages ("Party"; "Other" shows nothing) – the same as
// EVENT_KINDS in public/js/data.js
const KIND_LABELS: Record<Event['kind'], string> = {
  party: 'Party',
  opening: 'Exhibition opening',
  premiere: 'Video premiere',
  release: 'Release',
  drop: 'Merch drop',
  playlist: 'Playlist release',
  other: '',
}

export function eventKindLabel(kind: Event['kind'] | null | undefined): string {
  return kind ? KIND_LABELS[kind] || '' : ''
}

// "2026-12-24T22:00+01:00" with a time, otherwise just the day
function startOf(day: string | undefined, time: string | null | undefined): string | undefined {
  if (!day) {
    return undefined
  }

  const clock = time?.padStart(5, '0')

  return clock ? `${day}T${clock}${centralEuropeanOffset(day, clock)}` : day
}

// Where the event leads: its own link, otherwise its place on /events
export function eventUrl(event: Pick<Event, 'link' | 'slug'>, base: string): string {
  const link = event.link?.trim()

  if (link) {
    return link.startsWith('/') ? base + link : link
  }

  return `${base}/events#${encodeURIComponent(event.slug)}`
}

// JSON-LD of an event: parties as "MusicEvent", openings as "ExhibitionEvent", the rest "Event"
export function eventItemJsonLd(event: Event, base: string) {
  const poster = asMedia(event.posters?.[0])
  const image = absolute(base, imageUrl(poster))
  const type =
    event.kind === 'party' ? 'MusicEvent' : event.kind === 'opening' ? 'ExhibitionEvent' : 'Event'

  return {
    '@type': type,
    name: event.title,
    description: event.description || undefined,
    startDate: startOf(event.date?.slice(0, 10), event.time),
    endDate: event.endDate ? event.endDate.slice(0, 10) : undefined,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: event.location
      ? { '@type': 'Place', name: event.location, address: event.location }
      : undefined,
    image: image ? [image] : undefined,
    url: eventUrl(event, base),
    organizer: { '@type': 'Organization', name: SITE_NAME, url: base },
  }
}
