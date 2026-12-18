// <img> of a medium for pages built on the server (start page, radio): the chosen size as src,
// all generated sizes as srcset – the same as setImageSources in public/js/elements.js.
import type { Media } from '../payload-types'
import {
  firstSize,
  sizeAndLarger,
  srcsetCandidates,
  srcsetValue,
  type ImageSize,
} from '../domain/media-sizes'
import { escapeHtml } from '../shared/html'

type ImageOptions = {
  size: ImageSize
  sizes: string
  alt: string
  lazy?: boolean
  priority?: boolean
}

export function imageHtml(media: Media, options: ImageOptions): string {
  const chosen = firstSize(media, sizeAndLarger(options.size))
  const src = chosen?.url || media.url || ''
  const candidates = srcsetCandidates(media, { unique: true })
  const width = chosen?.width || media.width
  const height = chosen?.height || media.height

  return (
    `<img src="${escapeHtml(src)}"` +
    (candidates.length > 1
      ? ` srcset="${escapeHtml(srcsetValue(candidates))}" sizes="${escapeHtml(options.sizes)}"`
      : '') +
    (width && height ? ` width="${width}" height="${height}"` : '') +
    ` alt="${escapeHtml(options.alt)}" decoding="async"` +
    (options.lazy ? ' loading="lazy"' : '') +
    (options.priority ? ' fetchpriority="high"' : '') +
    '>'
  )
}
