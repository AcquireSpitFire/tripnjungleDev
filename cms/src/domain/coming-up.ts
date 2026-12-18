// What the start page announces (src/web/hub.ts builds its HTML): the items of "Coming up" made
// from exhibitions, events and songs of the month, and the rule which of them are announced at
// all. No database: the sources in src/services/coming-up.ts load the documents.
import type { Event, Exhibition, Media, SongPick } from '../payload-types'
import { dayOf } from '../shared/dates'
import { eventKindLabel } from './events'
import { hasUpcomingDate } from './exhibitions'
import { asMedia, isImage } from './media-url'
import { releaseDay } from './song-months'
import { getYouTubeId } from './youtube'

// "24 December 2026" of a stored date (day in Vienna)
function formatDay(value: string): string {
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Europe/Vienna',
      })
}

export type ComingUpItem = {
  title: string
  // "Party", "Video premiere" … (events only)
  kind: string
  dateLabel: string
  // For sorting; null = "Coming soon" (always at the end)
  date: string | null
  poster: Media | null
  // Where poster and caption lead; null = not clickable (locked exhibition, event without link)
  href: string | null
  external: boolean
  // Exhibition id for the intro video (public/js/pages/intro.js), if it has one
  introId: string | null
}

function exhibitionItem(exhibition: Exhibition): ComingUpItem {
  const comingSoon = exhibition.release === 'comingSoon'
  const open = exhibition.locked === false
  const poster = asMedia(exhibition.posters?.[0])

  return {
    title: exhibition.title,
    kind: '',
    dateLabel: comingSoon ? 'Coming soon' : formatDay(exhibition.date || ''),
    date: comingSoon ? null : exhibition.date || null,
    poster: isImage(poster) ? poster : null,
    href: open ? `/exhibition/${encodeURIComponent(exhibition.slug)}` : null,
    external: false,
    introId: open && getYouTubeId(exhibition.video) ? exhibition.slug : null,
  }
}

function eventItem(event: Event): ComingUpItem {
  const poster = asMedia(event.posters?.[0])
  const start = formatDay(event.date)
  const end = event.endDate && event.endDate.slice(0, 10) !== event.date.slice(0, 10)
  const link = event.link?.trim() || ''

  return {
    title: event.title,
    kind: eventKindLabel(event.kind),
    dateLabel: end ? `${start} – ${formatDay(event.endDate!)}` : start,
    date: event.date,
    poster: isImage(poster) ? poster : null,
    href: link || null,
    external: link.startsWith('https://'),
    introId: null,
  }
}

// Earliest first; "Coming soon" at the end, in the order they came
function byDate(a: ComingUpItem, b: ComingUpItem): number {
  if (a.date === null || b.date === null) {
    return Number(a.date === null) - Number(b.date === null)
  }

  return a.date.localeCompare(b.date)
}

// Kind label of an announced song of the month (also tells it apart in src/web/hub.ts topOfPageHtml)
export const SONG_KIND = 'Song of the month'

function songItem(pick: SongPick): ComingUpItem {
  const day = releaseDay(pick.month)
  const image = asMedia(pick.image)

  return {
    title: `${pick.title} – ${pick.artist}`,
    kind: SONG_KIND,
    dateLabel: formatDay(day),
    date: day,
    poster: isImage(image) ? image : null,
    href: '/radio',
    external: false,
    introId: null,
  }
}

// ---------- Announcements by priority ----------
//
// Every candidate of "Coming up" has a priority (PRIORITY). Those with PRIORITY.always are always
// shown. All others are only announced from ANNOUNCE_DAYS days before their day up to the day
// itself – and only if nothing of a higher priority (a lower number) falls into that week, shown
// or not:
//   0. exhibitions and all events but playlist releases (always shown)
//   1. playlist releases: only if no exhibition/other event falls into their week
//   2. songs of the month (out on the 1st of their month): only if neither an exhibition/other
//      event nor a playlist release falls into their week
// A new kind of announcement gets a priority here and a source in src/services/coming-up.ts.

export const PRIORITY = { always: 0, playlist: 1, song: 2 } as const

export const ANNOUNCE_DAYS = 7

// A day range "YYYY-MM-DD" (both included)
export type DayRange = { from: string; to: string }

export type Announcement<T> = {
  priority: number
  // When it takes place; null = no date yet ("Coming soon": never blocks anything)
  days: DayRange | null
  value: T
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`)

  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

function overlaps(a: DayRange, b: DayRange): boolean {
  return a.from <= b.to && b.from <= a.to
}

// Which announcements to show today, in the order given. Pure (no database, "today" given), so
// the rule can be checked with fixed dates (scripts/access/hub.ts, tests/unit/hub.test.ts).
export function chooseAnnouncements<T>(today: string, candidates: Announcement<T>[]): T[] {
  const shown = candidates.filter((candidate) => {
    if (candidate.priority === PRIORITY.always) {
      return true
    }

    if (!candidate.days) {
      return false
    }

    const day = candidate.days.to
    const week = { from: addDays(day, -ANNOUNCE_DAYS), to: day }
    const due = today >= week.from && today <= day
    const blocked = candidates.some(
      (other) =>
        other.priority < candidate.priority && other.days !== null && overlaps(other.days, week),
    )

    return due && !blocked
  })

  return shown.map((candidate) => candidate.value)
}

// ---------- The candidates ----------

// Exhibitions with an upcoming date or "Coming soon"
export function exhibitionAnnouncements(exhibitions: Exhibition[]): Announcement<ComingUpItem>[] {
  return exhibitions
    .filter((exhibition) => hasUpcomingDate(exhibition) || exhibition.release === 'comingSoon')
    .map((exhibition) => {
      const day =
        exhibition.release !== 'comingSoon' && exhibition.date ? dayOf(exhibition.date) : null

      return {
        priority: PRIORITY.always,
        days: day ? { from: day, to: day } : null,
        value: exhibitionItem(exhibition),
      }
    })
}

// Upcoming events; playlist releases with their own priority
export function eventAnnouncements(events: Event[]): Announcement<ComingUpItem>[] {
  return events.map((event) =>
    event.kind === 'playlist'
      ? {
          priority: PRIORITY.playlist,
          days: { from: dayOf(event.date), to: dayOf(event.date) },
          value: eventItem(event),
        }
      : {
          priority: PRIORITY.always,
          days: { from: dayOf(event.date), to: dayOf(event.endDate || event.date) },
          value: eventItem(event),
        },
  )
}

// New songs of the month, on the 1st of their month
export function songAnnouncements(picks: SongPick[]): Announcement<ComingUpItem>[] {
  return picks.map((pick) => {
    const day = releaseDay(pick.month)

    return { priority: PRIORITY.song, days: { from: day, to: day }, value: songItem(pick) }
  })
}

// "Coming up" today: the announcements that are shown, by date
export function comingUp(today: string, candidates: Announcement<ComingUpItem>[]): ComingUpItem[] {
  return chooseAnnouncements(today, candidates).sort(byDate)
}
