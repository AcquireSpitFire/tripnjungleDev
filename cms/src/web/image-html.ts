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
import { html, type SafeHtml } from '../shared/html'

type ImageOptions = {
  size: ImageSize
  sizes: string
  alt: string
  lazy?: boolean
  priority?: boolean
}

export function imageHtml(media: Media, options: ImageOptions): SafeHtml {
  const chosen = firstSize(media, sizeAndLarger(options.size))
  const src = chosen?.url || media.url || ''
  const candidates = srcsetCandidates(media, { unique: true })
  const width = chosen?.width || media.width
  const height = chosen?.height || media.height
  const srcset =
    candidates.length > 1 && html` srcset="${srcsetValue(candidates)}" sizes="${options.sizes}"`
  const size = width && height ? html` width="${width}" height="${height}"` : null

  return html`<img src="${src}"${srcset}${size} alt="${options.alt}" decoding="async"${
    options.lazy && html` loading="lazy"`
  }${options.priority && html` fetchpriority="high"`}>`
}
