// The cover of an exhibition: the gallery item ticked "Cover", otherwise the first item
// (src/backend/collections/Exhibitions.ts). The same rule as coverOf in public/js/data.js.
import type { Exhibition, Media } from '../payload-types'
import { asMedia } from './media-url'

type GalleryRow = NonNullable<Exhibition['gallery']>[number]

export function coverRow(exhibition: Pick<Exhibition, 'gallery'>): GalleryRow | null {
  const gallery = exhibition.gallery || []

  return gallery.find((row) => row.cover === true) || gallery[0] || null
}

export function coverMedia(exhibition: Pick<Exhibition, 'gallery'>): Media | null {
  return asMedia(coverRow(exhibition)?.file)
}
