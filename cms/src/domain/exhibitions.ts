// Rules of exhibitions (src/backend/collections/Exhibitions.ts) that need no database
import type { Exhibition, Media } from '../payload-types'
import { asMedia } from './media-url'

// An exhibition with a fixed date that is still to come (Coming soon has none and gets no event JSON-LD)
export function hasUpcomingDate(exhibition: Exhibition, now = new Date()): boolean {
  if (!exhibition.date || (exhibition.release && exhibition.release !== 'scheduled')) {
    return false
  }

  const today = new Date(now)

  today.setHours(0, 0, 0, 0)

  return new Date(exhibition.date) >= today
}

type GalleryRow = NonNullable<Exhibition['gallery']>[number]

export type GalleryPhoto = {
  // Place in the gallery (-1 = not in it)
  index: number
  row: GalleryRow | undefined
  media: Media | null
  // Its own name (row, then medium), may be ''
  name: string
  // Name for titles: photos without a name still get one ("Photo 2 of 9"), no duplicate titles
  label: string
  // The artist of the photo, otherwise those of the exhibition
  artists: Exhibition['artists']
  artistNames: string
}

// A photo of an exhibition's gallery by its media id (the photo pages, /exhibition/…/photo/<id>)
export function galleryPhoto(exhibition: Exhibition, mediaId: string): GalleryPhoto {
  const gallery = exhibition.gallery || []
  const index = gallery.findIndex(
    (entry) => String(asMedia(entry.file)?.id ?? entry.file) === mediaId,
  )
  const row = index >= 0 ? gallery[index] : undefined
  const media = asMedia(row?.file)
  const name = row?.name || media?.name || ''
  const artists = row?.artist ? [row.artist] : exhibition.artists

  return {
    index,
    row,
    media,
    name,
    label: name || (row ? `Photo ${index + 1} of ${gallery.length}` : ''),
    artists,
    artistNames: (artists || [])
      .map((artist) => (artist && typeof artist === 'object' ? artist.name : ''))
      .filter(Boolean)
      .join(' & '),
  }
}
