// The page format of /api/public/… (src/app/api/public/): exhibitions and events the way the
// browser modules use them (public/js/data.js). The pages never see a Payload document, only
// these fields, so the admin's data model can change without touching the browser – and nothing
// leaves the server that a page does not show.
//
//   exhibition: id (= slug), title, theme, description, date, time, location,
//               locked, visibility ("locked"|"link"|"public"), release ("scheduled"|"comingSoon"),
//               video (YouTube URL or ID), posters [ medium ], cover (one of the gallery items),
//               gallery [ medium ], artists [ artist ]
//   medium:     id, type ("image"|"video"), src, alt, name, width, height,
//               sizes { thumb, medium, large } (each { url, width, height }),
//               artist (only gallery items by someone else, otherwise null)
//   artist:     slug, name, link ("/artist/<slug>"), shortText
//   event:      isEvent, id (= slug), title, kind (label), description, date, endDate, time,
//               location, release, link, linkLabel, posters [ medium ]
//
// Locked content (cover, gallery) is not in the document of an anonymous visitor in the first
// place (field access, src/backend/collections/Exhibitions.ts): what is missing stays missing.
import type { Artist, Event, Exhibition, Media } from '../payload-types'
import { EVENT_KIND_LABELS } from '../domain/events'
import { IMAGE_SIZES, sizesOf, type ImageSize } from '../domain/media-sizes'

type Size = { url: string; width?: number | null; height?: number | null }

export type PublicArtist = { slug: string; name: string; link: string; shortText: string }

export type PublicMedium = {
  id: string
  type: 'image' | 'video'
  src: string
  alt: string
  name: string
  width?: number | null
  height?: number | null
  sizes: Partial<Record<ImageSize, Size>>
  artist: PublicArtist | null
}

export type PublicExhibition = {
  id: string
  title: string
  theme: string
  description: string
  date: string | null
  time: string
  location: string
  locked?: boolean | null
  visibility: 'locked' | 'link' | 'public'
  release: string
  video: string
  posters: PublicMedium[]
  cover: PublicMedium | null
  gallery: PublicMedium[]
  artists: PublicArtist[]
}

export type PublicEvent = {
  isEvent: true
  id: string
  title: string
  kind: string
  description: string
  date: string | null
  endDate: string | null
  time: string
  location: string
  release: 'scheduled'
  link: string
  linkLabel: string
  posters: PublicMedium[]
}

// A relation is a document only when it was loaded (depth 1); otherwise it is just an id
function loaded<T extends object>(value: number | T | null | undefined): T | null {
  return value && typeof value === 'object' ? value : null
}

function publicArtist(value: number | Artist | null | undefined): PublicArtist | null {
  const artist = loaded(value)

  if (!artist?.slug) {
    return null
  }

  return {
    slug: artist.slug,
    name: artist.name || '',
    link: '/artist/' + encodeURIComponent(artist.slug),
    // Artists with an external website have no text on this site
    shortText: artist.pageType === 'external' ? '' : artist.shortText || '',
  }
}

function publicMedium(
  value: number | Media | null | undefined,
  name?: string | null,
  alt?: string | null,
  artist?: number | Artist | null,
): PublicMedium | null {
  const media = loaded(value)

  if (!media?.url) {
    return null
  }

  const sizes: Partial<Record<ImageSize, Size>> = {}

  for (const size of IMAGE_SIZES) {
    const entry = sizesOf(media)[size]

    if (entry?.url) {
      sizes[size] = { url: entry.url, width: entry.width, height: entry.height }
    }
  }

  return {
    id: String(media.id),
    type: (media.mimeType || '').startsWith('video/') ? 'video' : 'image',
    src: media.url,
    // Alt text of the gallery row, otherwise the one of the file, otherwise the name
    alt: alt || media.alt || name || media.name || '',
    name: name || media.name || '',
    width: media.width,
    height: media.height,
    sizes,
    artist: publicArtist(artist),
  }
}

function publicPosters(posters: (number | Media)[] | null | undefined): PublicMedium[] {
  return (posters || [])
    .map((poster) => publicMedium(poster))
    .filter((poster): poster is PublicMedium => poster !== null)
}

export function publicExhibition(doc: Exhibition): PublicExhibition {
  const items = (doc.gallery || [])
    .map((row) => ({
      media: publicMedium(row.file, row.name, row.alt, row.artist),
      cover: row.cover === true,
    }))
    .filter((item): item is { media: PublicMedium; cover: boolean } => item.media !== null)
  // The cover: the item ticked "Cover", otherwise the first one – the same rule as
  // src/domain/cover.ts. It stands for the exhibition on the other pages (Exhibitions list); in the
  // exhibition itself it is a normal gallery item at its place.
  const cover = (items.find((item) => item.cover) || items[0])?.media || null

  return {
    id: doc.slug,
    title: doc.title,
    theme: doc.theme || '',
    description: doc.description || '',
    // "Coming soon" has no date, even if an old one is still stored
    date: doc.release === 'comingSoon' ? null : doc.date || null,
    time: doc.time || '',
    location: doc.location || '',
    locked: doc.locked,
    visibility: doc.visibility || (doc.locked === false ? 'public' : 'locked'),
    release: doc.release || 'scheduled',
    video: doc.video || '',
    posters: publicPosters(doc.posters),
    cover,
    gallery: items.map((item) => item.media),
    artists: (doc.artists || [])
      .map(publicArtist)
      .filter((artist): artist is PublicArtist => artist !== null),
  }
}

// "isEvent" tells an event apart from an exhibition in mixed lists; date, time, location and
// posters have the same shape as for exhibitions
export function publicEvent(doc: Event): PublicEvent {
  return {
    isEvent: true,
    id: doc.slug,
    title: doc.title,
    kind: EVENT_KIND_LABELS[doc.kind] || '',
    description: doc.description || '',
    date: doc.date || null,
    endDate: doc.endDate || null,
    time: doc.time || '',
    location: doc.location || '',
    release: 'scheduled',
    link: doc.link || '',
    linkLabel: doc.linkLabel || '',
    posters: publicPosters(doc.posters),
  }
}
