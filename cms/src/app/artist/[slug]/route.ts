// /artist/<slug>: the small page of an artist (Admin → Artists).
//   "Link to the artist's own website" → 302 to that address
//   "Mini page on Tripnjungle"        → portrait, short text, links, contact and
//                                        the public exhibitions of the artist
//                                        (HTML: src/web/pages/artist.ts)
// Rendered completely on the server (no JS, no API call from the browser).
import { getPayloadClient } from '@/backend/payload-client'
import { httpsUrl } from '@/domain/artists'
import { asMedia } from '@/domain/media-url'
import { findArtistBySlug, findOpenExhibitionsOf } from '@/services/artists'
import { getSiteSettings } from '@/services/site-settings'
import { html } from '@/shared/html'
import { SITE_NAME, serverUrl } from '@/shared/site-identity'
import { isSlug } from '@/shared/slug'
import { mediaOgImage, notFoundPage, ogImageValues } from '@/web/page'
import { artistBodyHtml, artistJsonLd } from '@/web/pages/artist'
import { htmlResponse, renderTemplate, summarize } from '@/web/render-template'
import { sectionValues } from '@/web/section-pages'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayloadClient()
  const nav = await sectionValues(payload)
  const base = serverUrl()

  const common = {
    ...ogImageValues(),
    ogType: 'profile',
    jsonLd: '',
  }

  const notFound = () =>
    notFoundPage('artist.html', {
      ...nav,
      ...common,
      title: 'Artist not found – ' + SITE_NAME,
      heading: 'Artist not found',
      description: 'This artist page does not exist.',
      canonical: base + '/artist/' + encodeURIComponent(slug),
      artistBody: html`<p>This artist page does not exist. <a href="/">Back to the home page</a></p>`,
    })

  if (!isSlug(slug)) {
    return notFound()
  }

  const artist = await findArtistBySlug(payload, slug)

  if (!artist) {
    return notFound()
  }

  if (artist.pageType === 'external') {
    const target = httpsUrl(artist.externalUrl)

    // The target comes from the admin: managers, and the artist account of this profile.
    // So an artist account can point its own page anywhere (https only, CR/LF impossible).
    // Accepted on purpose: every artist account is known personally and the pages are
    // checked (docs/OPERATIONS.md, "Security notes").
    return target
      ? new Response(null, {
          status: 302,
          headers: { Location: target, 'Cache-Control': 'public, s-maxage=60' },
        })
      : notFound()
  }

  const settings = await getSiteSettings(payload)
  const portrait = asMedia(artist.portrait)
  const exhibitions = await findOpenExhibitionsOf(payload, artist)
  const canonical = base + '/artist/' + encodeURIComponent(artist.slug)
  const description =
    summarize(artist.shortText) ||
    `${artist.name} – artist on ${SITE_NAME}: photo and video exhibitions.`

  return htmlResponse(
    renderTemplate('artist.html', {
      ...nav,
      ...common,
      title: `${artist.name} – ${SITE_NAME}`,
      heading: artist.name,
      description,
      canonical,
      ...ogImageValues(mediaOgImage(portrait, artist.name)),
      robots: 'index, follow',
      jsonLd: artistJsonLd(artist, portrait, canonical, base),
      artistBody: artistBodyHtml(artist, portrait, exhibitions, settings.contactEmail),
    }),
    // Short: withdrawn contact details must disappear quickly from caches
    { cache: 'public, s-maxage=60, stale-while-revalidate=300' },
  )
}
