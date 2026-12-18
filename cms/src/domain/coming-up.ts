// What the start page announces (src/web/hub.ts builds its HTML): the items of "Coming up" made
// from exhibitions, events and songs of the month, and the rule which playlist releases and songs
// are announced at all. No database: src/services/coming-up.ts loads the documents.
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
  // Exhibition id for the intro video (public/js/intro.js), if it has one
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

// ---------- Announcements with a lower priority ----------
//
// Playlist releases (events of the kind "playlist") and new songs of the month are only
// announced on the start page from ANNOUNCE_DAYS days before their day up to the day itself –
// and only if nothing more important happens in that week:
//   1. exhibitions and all other events (always shown)
//   2. playlist releases: only if no exhibition/other event falls into their week
//   3. songs of the month (out on the 1st of their month): only if neither an exhibition/other
//      event nor a playlist release falls into their week

// Kind label of an announced song of the month (also tells it apart in src/web/hub.ts topOfPageHtml)
export const SONG_KIND = 'Song of the month'

export const ANNOUNCE_DAYS = 7

// A day range "YYYY-MM-DD" (both included)
export type DayRange = { from: string; to: string }

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`)

  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

function overlaps(a: DayRange, b: DayRange): boolean {
  return a.from <= b.to && b.from <= a.to
}

// Which announcements to show today. Pure (no database, "today" given), so the rule can be
// checked with fixed dates (scripts/access/hub.ts, tests/unit/hub.test.ts).
export function chooseAnnouncements<P extends { day: string }, S extends { day: string }>(input: {
  today: string
  // When the exhibitions and other events take place
  busy: DayRange[]
  playlists: P[]
  songs: S[]
}): { playlists: P[]; songs: S[] } {
  const week = (day: string): DayRange => ({ from: addDays(day, -ANNOUNCE_DAYS), to: day })
  const isDue = (day: string) => input.today >= week(day).from && input.today <= day
  const playlists = input.playlists.filter(
    (playlist) =>
      isDue(playlist.day) && !input.busy.some((range) => overlaps(range, week(playlist.day))),
  )
  // Playlist releases block a song's week whether they are shown or not
  const busyForSongs = [
    ...input.busy,
    ...input.playlists.map((playlist) => ({ from: playlist.day, to: playlist.day })),
  ]
  const songs = input.songs.filter(
    (song) => isDue(song.day) && !busyForSongs.some((range) => overlaps(range, week(song.day))),
  )

  return { playlists, songs }
}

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

// Everything that is coming up: exhibitions with an upcoming date or "Coming soon", the upcoming
// events, playlist releases and new songs of the month only as announced by chooseAnnouncements –
// by date. The lists and the day "today" are given (src/services/coming-up.ts loads them).
export function comingUpItems(input: {
  today: string
  exhibitions: Exhibition[]
  events: Event[]
  picks: SongPick[]
}): ComingUpItem[] {
  const { exhibitions, events, picks } = input
  const upcomingExhibitions = exhibitions.filter(
    (exhibition) => hasUpcomingDate(exhibition) || exhibition.release === 'comingSoon',
  )
  const otherEvents = events.filter((event) => event.kind !== 'playlist')
  const busy: DayRange[] = [
    ...upcomingExhibitions
      .filter((exhibition) => exhibition.release !== 'comingSoon' && exhibition.date)
      .map((exhibition) => ({ from: dayOf(exhibition.date!), to: dayOf(exhibition.date!) })),
    ...otherEvents.map((event) => ({
      from: dayOf(event.date),
      to: dayOf(event.endDate || event.date),
    })),
  ]
  const announced = chooseAnnouncements({
    today: input.today,
    busy,
    playlists: events
      .filter((event) => event.kind === 'playlist')
      .map((event) => ({ day: dayOf(event.date), event })),
    songs: picks.map((pick) => ({ day: releaseDay(pick.month), pick })),
  })

  return [
    ...upcomingExhibitions.map(exhibitionItem),
    ...otherEvents.map(eventItem),
    ...announced.playlists.map(({ event }) => eventItem(event)),
    ...announced.songs.map(({ pick }) => songItem(pick)),
  ].sort(byDate)
}
