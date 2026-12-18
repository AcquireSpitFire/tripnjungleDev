// The start page as hub (src/app/route.ts → src/templates/index.html), built on the server so it is
// in the HTML right away (search engines, no jumping while loading):
//   - the poster of what comes next (exhibition, event, playlist release or song of the month),
//     large, at the top
//   - "Coming up": the other upcoming exhibitions and events, by date (a swipeable strip on phones)
//   - one tile per shown section (Site settings → Sections: order, teaser text and image)
// Everything is loaded the way an anonymous visitor sees it. Poster links with an intro video
// carry data-intro for public/js/intro.js, the only script of the page.
import type { Payload } from 'payload'

import type { Event, Exhibition, Media, SongPick } from '../payload-types'
import { eventKindLabel, findUpcomingEvents, todayInVienna } from './events'
import { imageHtml } from './image-html'
import { findComingPicks, releaseDay } from './radio'
import { escapeHtml } from './render-template'
import { asMedia, isImage } from './media-url'
import { findPublicExhibitions } from './public-exhibitions'
import { hasUpcomingDate } from './seo'
import { isSectionShown, visibleSections } from './sections'
import type { SiteSettings } from './site-settings'
import { getYouTubeId } from './youtube'

// How many items "Coming up" shows (the rest: /events)
const MAX_COMING_UP = 6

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

// Kind label of an announced song of the month (also tells it apart in topOfPageHtml)
const SONG_KIND = 'Song of the month'

export const ANNOUNCE_DAYS = 7

// A day range "YYYY-MM-DD" (both included)
export type DayRange = { from: string; to: string }

// "2026-12-24" in Vienna of a stored date
export function dayOf(value: string): string {
  const date = new Date(value)

  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(date)
}

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T12:00:00Z`)

  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

function overlaps(a: DayRange, b: DayRange): boolean {
  return a.from <= b.to && b.from <= a.to
}

// Which announcements to show today. Pure (no database, "today" given), so the rule can be
// checked with fixed dates (scripts/access/hub.ts).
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

// Everything that is coming up: exhibitions with an upcoming date or "Coming soon", and – while
// the section Events is shown – the published upcoming events; playlist releases and new songs of
// the month (radio shown) only as announced by chooseAnnouncements
export async function findComingUp(
  payload: Payload,
  settings: SiteSettings,
): Promise<ComingUpItem[]> {
  const [exhibitions, events, picks] = await Promise.all([
    findPublicExhibitions(payload),
    isSectionShown(settings, 'events') ? findUpcomingEvents(payload) : Promise.resolve([]),
    isSectionShown(settings, 'radio') ? findComingPicks(payload) : Promise.resolve([]),
  ])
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
    today: todayInVienna(),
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

// Opening tag of a poster: a link (with data-intro for an intro video) or a plain block
function posterOpen(item: ComingUpItem): { open: string; close: string } {
  if (!item.href) {
    return { open: '<div class="poster_locked">', close: '</div>' }
  }

  const attributes = [
    `href="${escapeHtml(item.href)}"`,
    item.external ? 'rel="noopener"' : '',
    item.introId ? `data-id="${escapeHtml(item.introId)}" data-intro="true"` : '',
  ].filter(Boolean)

  return { open: `<a ${attributes.join(' ')}>`, close: '</a>' }
}

function posterBlockHtml(item: ComingUpItem & { poster: Media }): string {
  const { open, close } = posterOpen(item)

  return (
    '<div id="front_poster" class="poster">' +
    open +
    imageHtml(item.poster, {
      size: 'large',
      sizes: '(max-width: 600px) 100vw, min(100vw, 70vh)',
      alt: item.poster.alt || `Poster: ${item.title}`,
      priority: true,
    }) +
    close +
    '</div>'
  )
}

// The large poster at the top: the first item that has one
export function frontPosterHtml(items: ComingUpItem[]): {
  html: string
  item: ComingUpItem | null
} {
  const item = items.find((candidate) => candidate.poster) || null

  return item?.poster
    ? { html: posterBlockHtml(item as ComingUpItem & { poster: Media }), item }
    : { html: '', item: null }
}

// Where the radio block goes: "top" = first thing on the page (its image loads with priority),
// "quiet" = no exhibition or event with a fixed date is coming (then the playlists come along)
export type RadioPlace = { top: boolean; quiet: boolean }

// The top of the start page with the radio (radioBlock builds the song of the month – and in a
// quiet time the playlists – for its place; null while the radio is off or has nothing to show):
//   - an exhibition or event with a fixed date is coming → its poster, the radio right below it
//   - otherwise (only "coming soon" or nothing) → the radio is the top; undated posters go to
//     "Coming up"
// Without a radio block it is the large poster as before. "item" = the item shown as the poster
// (left out of "Coming up").
export function topOfPageHtml(
  items: ComingUpItem[],
  radioBlock: ((place: RadioPlace) => string) | null,
): { html: string; item: ComingUpItem | null } {
  const fixed = items.filter((item) => item.date !== null && item.kind !== SONG_KIND)

  if (!fixed.length) {
    const radio = radioBlock?.({ top: true, quiet: true }) || ''

    return radio ? { html: radio, item: null } : frontPosterHtml(items)
  }

  const front = frontPosterHtml(fixed)
  const radio = radioBlock?.({ top: !front.item, quiet: false }) || ''

  return radio ? { html: front.html + radio, item: front.item } : frontPosterHtml(items)
}

// "Coming up" below the top: the other items (with or without poster), at most
// MAX_COMING_UP, and the link to all events while that section is shown
export function comingUpHtml(
  items: ComingUpItem[],
  skip: ComingUpItem | null,
  eventsShown: boolean,
): string {
  const shown = items.filter((item) => item !== skip).slice(0, MAX_COMING_UP)

  if (!shown.length) {
    return ''
  }

  const entries = shown.map((item) => {
    const { open, close } = posterOpen(item)
    const caption = [item.kind, item.title, item.dateLabel].filter(Boolean).join(' · ')
    const image = item.poster
      ? imageHtml(item.poster, {
          size: 'medium',
          sizes: '(max-width: 600px) 70vw, 25vw',
          alt: item.poster.alt || `Poster: ${item.title}`,
          lazy: true,
        })
      : `<span class="upcoming_placeholder">${escapeHtml(item.title)}</span>`

    return `${open}${image}<p class="upcoming_caption">${escapeHtml(caption)}</p>${close}`
  })

  return (
    '<section class="coming_up" aria-labelledby="coming_up_title">' +
    '<h2 class="section_title" id="coming_up_title">Coming up</h2>' +
    `<div class="upcoming">${entries.join('')}</div>` +
    (eventsShown ? '<p class="coming_up_all"><a href="/events">All events ›</a></p>' : '') +
    '</section>'
  )
}

// One tile per shown section, in the order of Site settings → Sections – except sections without
// a tile (About). The teaser images are loaded as a visitor: only public ones are shown (they are
// public while their section is).
export async function sectionTilesHtml(payload: Payload, settings: SiteSettings): Promise<string> {
  const sections = visibleSections(settings).filter((section) => section.tile !== false)
  const imageIds = sections
    .map((section) => section.teaserImageId)
    .filter((id): id is number | string => id !== null)
  const { docs: images } = imageIds.length
    ? await payload.find({
        collection: 'media',
        where: { id: { in: imageIds } },
        depth: 0,
        limit: imageIds.length,
        overrideAccess: false,
      })
    : { docs: [] as Media[] }
  const imageById = new Map(images.map((image) => [String(image.id), image]))

  const tiles = sections.map((section) => {
    const image =
      section.teaserImageId === null ? null : imageById.get(String(section.teaserImageId)) || null
    const visual = isImage(image)
      ? imageHtml(image, {
          size: 'medium',
          sizes: '(max-width: 600px) 100vw, 33vw',
          alt: '',
          lazy: true,
        })
      : '<span class="tile_placeholder" aria-hidden="true"></span>'

    return (
      `<a class="tile" href="${escapeHtml(section.path)}">` +
      visual +
      `<h3 class="tile_title">${escapeHtml(section.label)}</h3>` +
      (section.teaserText ? `<p class="tile_text">${escapeHtml(section.teaserText)}</p>` : '') +
      '</a>'
    )
  })

  return (
    '<section class="sections" aria-labelledby="sections_title">' +
    '<h2 class="section_title" id="sections_title">Explore</h2>' +
    `<div class="tile_grid">${tiles.join('')}</div>` +
    '</section>'
  )
}
