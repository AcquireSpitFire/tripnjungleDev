// Structured data (JSON-LD) of the pages: artists, exhibitions and events
import type { Event, Exhibition } from '../payload-types'
import { eventUrl } from '../domain/events'
import { centralEuropeanOffset } from '../shared/dates'
import { absolute, asMedia, imageUrl } from '../domain/media-url'
import { SITE_NAME } from '../shared/site-identity'

// JSON-LD "Person" entries for the credited artists (only populated profiles)
export function artistsJsonLd(artists: unknown[] | null | undefined, base: string) {
  const people = (artists || [])
    .filter((artist): artist is { name: string; slug: string } =>
      Boolean(artist && typeof artist === 'object' && 'slug' in artist && 'name' in artist),
    )
    .map((artist) => ({
      '@type': 'Person',
      name: artist.name,
      url: `${base}/artist/${encodeURIComponent(artist.slug)}`,
    }))

  return people.length ? people : undefined
}

// An exhibition with a fixed date that is still to come (Coming soon has none and gets no event JSON-LD)
export function hasUpcomingDate(exhibition: Exhibition): boolean {
  if (!exhibition.date || (exhibition.release && exhibition.release !== 'scheduled')) {
    return false
  }

  const today = new Date()

  today.setHours(0, 0, 0, 0)

  return new Date(exhibition.date) >= today
}

// JSON-LD "Event" for an upcoming exhibition
export function eventJsonLd(exhibition: Exhibition, base: string) {
  const poster = asMedia(exhibition.posters?.[0])
  const image = absolute(base, imageUrl(poster))
  const day = exhibition.date?.slice(0, 10)
  const time = exhibition.time?.padStart(5, '0')
  // With a time, the offset of Central European time (Austria, Germany) on that day
  const startDate = day
    ? time
      ? `${day}T${time}${centralEuropeanOffset(day, time)}`
      : day
    : undefined

  return {
    '@type': 'ExhibitionEvent',
    name: exhibition.title,
    description: exhibition.description || undefined,
    startDate,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: exhibition.location
      ? { '@type': 'Place', name: exhibition.location, address: exhibition.location }
      : undefined,
    image: image ? [image] : undefined,
    url: `${base}/exhibition/${encodeURIComponent(exhibition.slug)}`,
    organizer: { '@type': 'Organization', name: SITE_NAME, url: base },
  }
}

// "2026-12-24T22:00+01:00" with a time, otherwise just the day
function startOf(day: string | undefined, time: string | null | undefined): string | undefined {
  if (!day) {
    return undefined
  }

  const clock = time?.padStart(5, '0')

  return clock ? `${day}T${clock}${centralEuropeanOffset(day, clock)}` : day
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
