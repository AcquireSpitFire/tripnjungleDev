// The HTML of an artist's mini page (src/app/artist/[slug]/route.ts → src/web/templates/artist.html):
// portrait, short text, links, contact and the open exhibitions of the artist, and its JSON-LD.
import type { Artist, Exhibition, Media } from '../../payload-types'
import { artistLinks } from '../../domain/artists'
import { sizesOf, srcsetCandidates, srcsetValue } from '../../domain/media-sizes'
import { absolute, imageUrl } from '../../domain/media-url'
import { html, type SafeHtml } from '../../shared/html'
import { SITE_NAME } from '../../shared/site-identity'
import { jsonLdScript } from '../page'
import { summarize } from '../render-template'
import { htmlMailLink, htmlParagraphs, mailtoHref } from '../text-html'

function portraitHtml(portrait: Media | null, name: string): SafeHtml | null {
  const src = imageUrl(portrait, 'medium')

  if (!portrait || !src) {
    return null
  }

  const srcset = srcsetValue(srcsetCandidates(portrait))
  // Dimensions of the generated size: rotated correctly (the original may rely on EXIF)
  const medium = sizesOf(portrait).medium
  const width = medium?.width || portrait.width
  const height = medium?.height || portrait.height

  return html`<img class="artist_portrait" src="${src}"${
    srcset && html` srcset="${srcset}" sizes="(max-width: 600px) 100vw, 320px"`
  }${width && height ? html` width="${width}" height="${height}"` : null} alt="${
    portrait.alt || 'Portrait of ' + name
  }" decoding="async">`
}

function linksHtml(artist: Artist): SafeHtml | null {
  const links = artistLinks(artist)

  return links.length
    ? html`<ul class="artist_links">${links.map(
        ([label, url]) =>
          html`<li><a href="${url}" rel="noopener noreferrer" target="_blank">${label} ↗</a></li>`,
      )}</ul>`
    : null
}

function contactHtml(artist: Artist, siteContact: string | null | undefined): SafeHtml | null {
  if (artist.contactVia !== 'artist') {
    return html`<h2>Contact</h2><p>Inquiries via ${SITE_NAME}: ${htmlMailLink(siteContact, 'Contact e-mail')}</p>`
  }

  // Without the consent the API does not even return the details (field access)
  if (!artist.contactConsent) {
    return null
  }

  const email = (artist.contactEmail || '').trim()
  const phone = (artist.contactPhone || '').trim()
  const parts = [
    email && html`<a href="${mailtoHref(email)}">${email}</a>`,
    phone && html`<a href="tel:${phone.replace(/[^\d+]/g, '')}">${phone}</a>`,
  ].filter((part): part is SafeHtml => Boolean(part))

  return parts.length
    ? html`<h2>Contact</h2><p>${parts.map((part, index) => html`${index > 0 && html`<br>`}${part}`)}</p>`
    : null
}

function exhibitionsHtml(exhibitions: Exhibition[]): SafeHtml | null {
  return exhibitions.length
    ? html`<h2>Exhibitions</h2><ul class="artist_exhibitions">${exhibitions.map(
        (exhibition) =>
          html`<li><a href="/exhibition/${encodeURIComponent(exhibition.slug)}">${exhibition.title}</a>${
            exhibition.theme &&
            html` <span class="artist_exhibition_theme">${exhibition.theme}</span>`
          }</li>`,
      )}</ul>`
    : null
}

// Everything between the heading and the footer
export function artistBodyHtml(
  artist: Artist,
  portrait: Media | null,
  exhibitions: Exhibition[],
  siteContact: string | null | undefined,
): SafeHtml {
  const blocks = [
    portraitHtml(portrait, artist.name),
    htmlParagraphs(artist.shortText),
    linksHtml(artist),
    contactHtml(artist, siteContact),
    exhibitionsHtml(exhibitions),
  ].filter((block): block is SafeHtml => block !== null)

  return blocks.length
    ? html`${blocks.map((block, index) => html`${index > 0 && '\n'}${block}`)}`
    : html`<p>More about this artist soon.</p>`
}

export function artistJsonLd(
  artist: Artist,
  portrait: Media | null,
  canonical: string,
  base: string,
): SafeHtml | null {
  const sameAs = artistLinks(artist).map(([, url]) => url)
  const image = absolute(base, imageUrl(portrait, 'large'))

  return jsonLdScript({
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: artist.name,
    url: canonical,
    description: summarize(artist.shortText) || undefined,
    image: image || undefined,
    sameAs: sameAs.length ? sameAs : undefined,
  })
}
