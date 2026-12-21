// The values of an exhibition page (src/app/exhibition/[slug]/route.ts →
// src/web/templates/exhibition.html) the server builds: preview image, JSON-LD and the preload of
// the first slide.
import type { Exhibition, Media } from '../../payload-types'
import { coverMedia } from '../../domain/cover'
import { hasUpcomingDate } from '../../domain/exhibitions'
import { srcsetCandidates, srcsetValue } from '../../domain/media-sizes'
import { absolute, asMedia, imageUrl, isImage } from '../../domain/media-url'
import { html, type SafeHtml } from '../../shared/html'
import { SITE_NAME } from '../../shared/site-identity'
import { jsonLdScript, mediaOgImage, type OgImage } from '../page'
import { artistsJsonLd, eventJsonLd } from '../seo'

// The first image of the slideshow is the most important one of the page (LCP): the browser may
// fetch it before the scripts run. Same size choice as the slideshow (public/js/elements.js).
export function preloadFirstImage(exhibition: Exhibition): SafeHtml | null {
  const first = [...(exhibition.gallery || []).map((row) => asMedia(row.file))].find(
    (media): media is Media => Boolean(media),
  )
  const href = isImage(first) ? imageUrl(first, 'medium') : null

  if (!first || !href) {
    return null
  }

  const srcset = srcsetValue(srcsetCandidates(first))

  return html`<link rel="preload" as="image" href="${href}" fetchpriority="high"${
    srcset &&
    html` imagesrcset="${srcset}" imagesizes="(max-width: 600px) 100vw, min(1200px, 90vw)"`
  }>`
}

// The poster, otherwise the cover; link-only pages show no image to link previews (the address
// is shared on purpose)
export function exhibitionOgImage(exhibition: Exhibition): OgImage | null {
  return exhibition.visibility === 'link'
    ? null
    : mediaOgImage(asMedia(exhibition.posters?.[0]), 'Poster: ' + exhibition.title) ||
        mediaOgImage(coverMedia(exhibition), exhibition.title)
}

// The gallery as ImageGallery (open exhibitions only) and the exhibition as event while its date
// is coming; link-only pages are noindex and carry no structured data of their own
export function exhibitionJsonLd(
  exhibition: Exhibition,
  input: { description: string; canonical: string; base: string },
): SafeHtml | null {
  const { description, canonical, base } = input
  const graph: Record<string, unknown>[] = []

  if (exhibition.locked === false) {
    const images = (exhibition.gallery || [])
      .map((row) => absolute(base, imageUrl(asMedia(row.file), 'large')))
      .filter(Boolean)

    graph.push({
      '@type': 'ImageGallery',
      name: exhibition.title,
      description: description || undefined,
      url: canonical,
      image: images,
      about: exhibition.theme || undefined,
      creator: artistsJsonLd(exhibition.artists, base),
      isPartOf: { '@type': 'WebSite', name: SITE_NAME, url: base },
    })
  }

  if (hasUpcomingDate(exhibition) && exhibition.visibility !== 'link') {
    graph.push(eventJsonLd(exhibition, base))
  }

  return graph.length ? jsonLdScript({ '@context': 'https://schema.org', '@graph': graph }) : null
}
