// /exhibition/<id>: serves src/web/templates/exhibition.html with title, theme and description
// (rendered on the server, so they are there without JavaScript), meta data, the preview image
// and JSON-LD (src/web/pages/exhibition.ts). Slideshow, gallery and video are rendered by public/js/pages/exhibition.js in the
// browser (from sessionStorage or the API).
//
// Only what visitors may see goes into the HTML: findPublicExhibitions loads the exhibition as an
// anonymous visitor, so a locked one has no cover and no gallery here (and no image addresses).
import { getPayloadClient } from '@/backend/payload-client'
import { findPublicExhibitions } from '@/services/public-exhibitions'
import { SITE_DESCRIPTION, SITE_NAME, serverUrl } from '@/shared/site-identity'
import { isSlug } from '@/shared/slug'
import { notFoundPage, ogImageValues } from '@/web/page'
import { exhibitionJsonLd, exhibitionOgImage, preloadFirstImage } from '@/web/pages/exhibition'
import { htmlResponse, renderTemplate, summarize } from '@/web/render-template'
import { sectionValues } from '@/web/section-pages'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const payload = await getPayloadClient()
  const nav = await sectionValues(payload)
  const base = serverUrl()

  const notFound = () =>
    notFoundPage('exhibition.html', {
      ...nav,
      ogType: 'article',
      title: 'Exhibition not found – ' + SITE_NAME,
      description: SITE_DESCRIPTION,
      canonical: base + '/exhibition/' + encodeURIComponent(slug),
      heading: 'Exhibition not found',
      descriptionText: 'This exhibition does not exist (anymore).',
    })

  if (!isSlug(slug)) {
    return notFound()
  }

  const [exhibition] = await findPublicExhibitions(payload, { slug: { equals: slug } })

  if (!exhibition) {
    return notFound()
  }

  const locked = exhibition.locked !== false
  // "Locked with link": the page is served, but should not show up anywhere
  const linkOnly = exhibition.visibility === 'link'
  const canView = !locked || linkOnly
  const canonical = base + '/exhibition/' + encodeURIComponent(exhibition.slug)
  const description = summarize(
    exhibition.description || [exhibition.theme, SITE_DESCRIPTION].filter(Boolean).join(' – '),
  )

  return htmlResponse(
    renderTemplate('exhibition.html', {
      ...nav,
      ogType: 'article',
      title: `${exhibition.title}${exhibition.theme ? ' – ' + exhibition.theme : ''} – ${SITE_NAME}`,
      description,
      canonical,
      ...ogImageValues(exhibitionOgImage(exhibition)),
      robots: linkOnly ? 'noindex, nofollow' : locked ? 'noindex, follow' : 'index, follow',
      jsonLd: exhibitionJsonLd(exhibition, { description, canonical, base }),
      headExtra: canView ? preloadFirstImage(exhibition) : null,
      heading: exhibition.title,
      theme: exhibition.theme || '',
      descriptionText: canView
        ? exhibition.description || ''
        : 'This exhibition is not available yet.',
    }),
  )
}
