// A medium as the pages use it: a populated reference or nothing, whether it is an image, and the
// best public address of it (relative or absolute).
import type { Media } from '../payload-types'
import { firstSize, type ImageSize } from './media-sizes'

type MediaRef = number | string | Media | null | undefined

export function asMedia(ref: MediaRef): Media | null {
  return ref && typeof ref === 'object' ? ref : null
}

export function isImage(media: Media | null | undefined): media is Media {
  return Boolean(media && (media.mimeType || '').startsWith('image/'))
}

// Best public image URL of a medium: the requested size, then the other generated sizes.
// The original only as a last resort (GIFs, images without generated sizes): visitors cannot
// load original photos (EXIF/GPS, see src/backend/collections/Media.ts). Videos are no images: null.
export function imageUrl(media: Media | null, size: ImageSize = 'large'): string | null {
  if (!isImage(media)) {
    return null
  }

  return firstSize(media, [size, 'large', 'medium', 'thumb'])?.url || media.url || null
}

export function absolute(base: string, url: string | null): string | null {
  if (!url) {
    return null
  }

  return /^https?:\/\//.test(url) ? url : base + url
}
