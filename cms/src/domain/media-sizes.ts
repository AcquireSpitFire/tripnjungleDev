// The generated web sizes of an uploaded image (src/backend/collections/Media.ts): which one to use and the
// srcset of all of them. One place for the size names and the fallbacks, so the pages, the preview
// images and the watermark never pick differently. The browser gets the sizes in this order from
// /api/public/ (src/web/public-api.ts) and has the same list in public/js/data.js (SIZE_ORDER).
import type { Media } from '../payload-types'

// From small to large
export const IMAGE_SIZES = ['thumb', 'medium', 'large'] as const

export type ImageSize = (typeof IMAGE_SIZES)[number]

export type SizeEntry = {
  url?: string | null
  width?: number | null
  height?: number | null
  filename?: string | null
}

export type SrcsetCandidate = SizeEntry & { url: string; width: number }

export function sizesOf(media: Pick<Media, 'sizes'>): Partial<Record<ImageSize, SizeEntry>> {
  return (media.sizes || {}) as Partial<Record<ImageSize, SizeEntry>>
}

// The first size in this order that has a file, or null
export function firstSize(
  media: Pick<Media, 'sizes'>,
  order: readonly ImageSize[],
): SizeEntry | null {
  const sizes = sizesOf(media)

  return order.map((name) => sizes[name]).find((entry) => entry?.url) || null
}

// The requested size and the larger ones, from small to large (never a smaller one: it would look
// blurred)
export function sizeAndLarger(size: ImageSize): ImageSize[] {
  return IMAGE_SIZES.slice(IMAGE_SIZES.indexOf(size))
}

// Every size with an address and a width, from small to large. "unique": each file once – small
// originals get the same file for every size (never enlarged).
export function srcsetCandidates(
  media: Pick<Media, 'sizes'>,
  options: { unique?: boolean } = {},
): SrcsetCandidate[] {
  const sizes = sizesOf(media)
  const candidates = IMAGE_SIZES.map((name) => sizes[name]).filter(
    (entry): entry is SrcsetCandidate => Boolean(entry?.url && entry.width),
  )

  return options.unique
    ? candidates.filter(
        (entry, index, all) => all.findIndex((other) => other.url === entry.url) === index,
      )
    : candidates
}

// "a.webp 400w, b.webp 1280w" (not escaped: the caller puts it into an attribute)
export function srcsetValue(candidates: SrcsetCandidate[]): string {
  return candidates.map((entry) => `${entry.url} ${entry.width}w`).join(', ')
}
