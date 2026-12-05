// <img> of a medium for pages built on the server (start page, radio): the chosen size as src,
// all generated sizes as srcset – the same as setImageSources in public/js/elements.js.
import type { Media } from '../payload-types'
import { escapeHtml } from './render-template'

type ImageOptions = {
  size: 'thumb' | 'medium' | 'large'
  sizes: string
  alt: string
  lazy?: boolean
  priority?: boolean
}

type SizeEntry = { url?: string | null; width?: number | null; height?: number | null }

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
