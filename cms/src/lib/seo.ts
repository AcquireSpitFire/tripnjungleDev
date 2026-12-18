// Structured data (JSON-LD) of the pages: artists, exhibitions as events
import type { Exhibition } from '../payload-types'
import { absolute, asMedia, imageUrl } from './media-url'
import { SITE_NAME } from './site-identity'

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

// "+01:00" in winter, "+02:00" in summer
export function centralEuropeanOffset(day: string, time: string): string {
  const moment = new Date(`${day}T${time}:00Z`)
  const name = Number.isNaN(moment.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Vienna', timeZoneName: 'longOffset' })
        .formatToParts(moment)
        .find((part) => part.type === 'timeZoneName')?.value || ''
  const offset = name.replace('GMT', '')

  return /^[+-]\d{2}:\d{2}$/.test(offset) ? offset : '+01:00'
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
