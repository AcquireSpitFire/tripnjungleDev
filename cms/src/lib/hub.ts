// The start page as hub (src/app/route.ts → src/templates/index.html), built on the server so it is
// in the HTML right away (search engines, no jumping while loading):
//   - the poster of what comes next (exhibition or event), large, above the slideshow
//   - "Coming up": the other upcoming exhibitions and events, by date
//   - one tile per shown section (Site settings → Sections: order, teaser text and image)
// Everything is loaded the way an anonymous visitor sees it. The slideshow itself stays in
// public/js/script.js; poster links with an intro video carry data-intro for public/js/intro.js.
import type { Payload } from 'payload'

import type { Event, Exhibition, Media } from '../payload-types'
import { eventKindLabel, findUpcomingEvents } from './events'
import { escapeHtml } from './render-template'
import { asMedia, findPublicExhibitions, hasUpcomingDate, isImage } from './seo'
import { isSectionShown, visibleSections } from './sections'
import type { SiteSettings } from './site-settings'
import { getYouTubeId } from './youtube'

// How many items "Coming up" shows below the slideshow (the rest: /events)
const MAX_COMING_UP = 6

type ImageOptions = {
  size: 'thumb' | 'medium' | 'large'
  sizes: string
  alt: string
  lazy?: boolean
  priority?: boolean
}

type SizeEntry = { url?: string | null; width?: number | null; height?: number | null }

// <img> with srcset of the generated sizes – the same as setImageSources in public/js/elements.js
export function imageHtml(media: Media, options: ImageOptions): string {
  const sizes = (media.sizes || {}) as Record<string, SizeEntry | undefined>
  const order = ['thumb', 'medium', 'large']
  const chosen =
    order
      .slice(order.indexOf(options.size))
      .map((name) => sizes[name])
      .find((entry) => entry?.url) || null
  const src = chosen?.url || media.url || ''
  // Each file once: small originals get the same file for every size (never enlarged)
  const candidates = order
    .map((name) => sizes[name])
    .filter((entry): entry is SizeEntry & { url: string; width: number } =>
      Boolean(entry?.url && entry.width),
    )
    .filter((entry, index, all) => all.findIndex((other) => other.url === entry.url) === index)
  const width = chosen?.width || media.width
  const height = chosen?.height || media.height

  return (
    `<img src="${escapeHtml(src)}"` +
    (candidates.length > 1
      ? ` srcset="${escapeHtml(candidates.map((entry) => `${entry.url} ${entry.width}w`).join(', '))}" sizes="${escapeHtml(options.sizes)}"`
      : '') +
    (width && height ? ` width="${width}" height="${height}"` : '') +
    ` alt="${escapeHtml(options.alt)}" decoding="async"` +
    (options.lazy ? ' loading="lazy"' : '') +
    (options.priority ? ' fetchpriority="high"' : '') +
    '>'
  )
}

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

// Everything that is coming up: exhibitions with an upcoming date or "Coming soon", and – while
// the section Events is shown – the published upcoming events
export async function findComingUp(
  payload: Payload,
  settings: SiteSettings,
): Promise<ComingUpItem[]> {
  const [exhibitions, events] = await Promise.all([
    findPublicExhibitions(payload),
    isSectionShown(settings, 'events') ? findUpcomingEvents(payload) : Promise.resolve([]),
  ])

  return [
    ...exhibitions
      .filter((exhibition) => hasUpcomingDate(exhibition) || exhibition.release === 'comingSoon')
      .map(exhibitionItem),
    ...events.map(eventItem),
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

// The large poster above the slideshow: the first item that has one
export function frontPosterHtml(items: ComingUpItem[]): {
  html: string
  item: ComingUpItem | null
} {
  const item = items.find((candidate) => candidate.poster) || null

  if (!item?.poster) {
    return { html: '', item: null }
  }

  const { open, close } = posterOpen(item)

  return {
    item,
    html:
      '<div id="front_poster" class="poster">' +
      open +
      imageHtml(item.poster, {
        size: 'large',
        sizes: '(max-width: 600px) 100vw, min(100vw, 70vh)',
        alt: item.poster.alt || `Poster: ${item.title}`,
        priority: true,
      }) +
      close +
      '</div>',
  }
}

// "Coming up" below the slideshow: the other items (with or without poster), at most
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
          sizes: '(max-width: 600px) 100vw, 25vw',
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

// One tile per shown section, in the order of Site settings → Sections. The teaser images are
// loaded as a visitor: only public ones are shown (they are public while their section is).
export async function sectionTilesHtml(payload: Payload, settings: SiteSettings): Promise<string> {
  const sections = visibleSections(settings)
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
