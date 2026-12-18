// The values of a photo page (src/app/exhibition/[slug]/photo/[photo]/route.ts →
// src/web/templates/photo.html): description, JSON-LD (the photo as ImageObject, its prints as
// Product) and the "Report this content" link.
import type { Exhibition, Media } from '../../payload-types'
import type { GalleryPhoto } from '../../domain/exhibitions'
import { copiesLeft, type Offer } from '../../domain/shop/offers'
import { html, type SafeHtml } from '../../shared/html'
import { SITE_DESCRIPTION, SITE_NAME } from '../../shared/site-identity'
import { jsonLdScript } from '../page'
import { summarize } from '../render-template'
import { artistsJsonLd } from '../seo'
import { mailtoHref } from '../text-html'

export function photoDescription(exhibition: Exhibition, photo: GalleryPhoto): string {
  return summarize(
    [
      photo.name,
      photo.row?.alt || photo.media?.alt,
      exhibition.title + (exhibition.theme ? ' – ' + exhibition.theme : ''),
    ]
      .filter(Boolean)
      .join(' · ') || SITE_DESCRIPTION,
  )
}

// The prints of the photo with a fixed price as schema.org products
function printsJsonLd(
  offers: Offer[],
  taken: Map<string, number>,
  pageUrl: string,
  image: string,
): Record<string, unknown>[] {
  return offers.map((offer) => ({
    '@type': 'Product',
    name: `${offer.photoName} – ${offer.label}`,
    description:
      [offer.size, offer.material, offer.details].filter(Boolean).join(' · ') || undefined,
    image: image || undefined,
    offers: {
      '@type': 'Offer',
      price: (offer.price ?? 0).toFixed(2),
      priceCurrency: 'EUR',
      availability:
        copiesLeft(offer, taken) === 0
          ? 'https://schema.org/SoldOut'
          : 'https://schema.org/InStock',
      url: pageUrl,
    },
  }))
}

// The photo as ImageObject and its prints; videos get no image data (they are no images)
export function photoJsonLd(input: {
  exhibition: Exhibition
  photo: GalleryPhoto & { media: Media }
  image: string
  pageUrl: string
  exhibitionUrl: string
  base: string
  prints: { offers: Offer[]; taken: Map<string, number> }
}): SafeHtml | null {
  const { exhibition, photo, image, pageUrl, base } = input
  const credit = photo.artistNames || SITE_NAME

  return jsonLdScript({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'ImageObject',
        name: photo.label,
        description: photo.row?.alt || photo.media.alt || undefined,
        contentUrl: image,
        url: pageUrl,
        width: photo.media.sizes?.large?.width || undefined,
        height: photo.media.sizes?.large?.height || undefined,
        creator: artistsJsonLd(photo.artists, base),
        creditText: credit,
        copyrightNotice: `© ${credit}`,
        isPartOf: {
          '@type': 'ImageGallery',
          name: exhibition.title,
          url: base + input.exhibitionUrl,
        },
      },
      ...printsJsonLd(input.prints.offers, input.prints.taken, pageUrl, image),
    ],
  })
}

// "Report this content" (Digital Services Act, Art. 16): an e-mail to the contact point of the
// legal notice with the address of the photo already in it; null without an address
export function reportLinkHtml(email: string | null | undefined, pageUrl: string): SafeHtml | null {
  if (!email) {
    return null
  }

  const subject = encodeURIComponent('Report of illegal content')
  const body = encodeURIComponent(
    `Content: ${pageUrl}\n\nWhy it is illegal:\n\nMy name and e-mail address:\n\nI make this report in good faith; it is accurate and complete.`,
  )

  const href = `${mailtoHref(email)}?subject=${subject}&body=${body}`

  return html`<p class="report_line"><a href="${href}">Report this content</a></p>`
}
