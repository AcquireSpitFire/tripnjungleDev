// /exhibition/<exhibition id>/photo/<media id>: page of a single photo – the target of the QR
// codes (via /p/<media id>). Serves src/web/templates/photo.html with title, description, preview
// image and JSON-LD (the photo as ImageObject, its prints as Product while the shop is open;
// src/web/pages/photo.ts); public/js/pages/photo.js renders the photo.
// Visibility as for the exhibition: public and "locked with link" show the photo,
// locked exhibitions show "not available yet" (the photo is not even sent).
import { getPayloadClient } from '@/backend/payload-client'
import { galleryPhoto } from '@/domain/exhibitions'
import { absolute, imageUrl, isImage } from '@/domain/media-url'
import { findPublicExhibitions } from '@/services/public-exhibitions'
import { findPhotoPrints } from '@/services/shop/catalog'
import { getSiteSettings } from '@/services/site-settings'
import { SITE_NAME, serverUrl } from '@/shared/site-identity'
import { isSlug } from '@/shared/slug'
import { mediaOgImage, missingPhotoPage, ogImageValues } from '@/web/page'
import { photoDescription, photoJsonLd, reportLinkHtml } from '@/web/pages/photo'
import { htmlResponse, renderTemplate } from '@/web/render-template'
import { sectionValues } from '@/web/section-pages'

export const dynamic = 'force-dynamic'

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string; photo: string }> },
) {
  const { slug, photo } = await params
  const payload = await getPayloadClient()
  const nav = await sectionValues(payload)
  const base = serverUrl()

  const missing = () =>
    missingPhotoPage(
      nav,
      `${base}/exhibition/${encodeURIComponent(slug)}/photo/${encodeURIComponent(photo)}`,
    )

  if (!isSlug(slug) || !/^\d{1,12}$/.test(photo)) {
    return missing()
  }

  const [exhibition] = await findPublicExhibitions(payload, { slug: { equals: slug } })

  if (!exhibition) {
    return missing()
  }

  const locked = exhibition.locked !== false
  const linkOnly = exhibition.visibility === 'link'
  const exhibitionUrl = `/exhibition/${encodeURIComponent(exhibition.slug)}`
  const pageUrl = `${base}${exhibitionUrl}/photo/${encodeURIComponent(photo)}`
  // Visitors only get the gallery when the content is open (public or with link)
  const shown = galleryPhoto(exhibition, photo)

  if ((!locked || linkOnly) && !shown.row) {
    return missing()
  }

  const { media, row, name, label } = shown
  const isPhoto = !locked && isImage(media)
  const image = isPhoto ? absolute(base, imageUrl(media, 'large')) : null
  // Locked photos are not even sent; videos get no image data
  const jsonLd =
    isPhoto && media && image
      ? photoJsonLd({
          exhibition,
          photo: { ...shown, media },
          image,
          pageUrl,
          exhibitionUrl,
          base,
          prints: await findPhotoPrints(payload, exhibition, String(media.id)),
        })
      : ''
  const site = await getSiteSettings(payload)

  return htmlResponse(
    renderTemplate('photo.html', {
      ...nav,
      ogType: 'article',
      canonical: pageUrl,
      title: `${label ? label + ' – ' : ''}${exhibition.title} – ${SITE_NAME}`,
      description: photoDescription(exhibition, shown),
      ...ogImageValues(isPhoto ? mediaOgImage(media, row?.alt || media?.alt || label) : null),
      robots: linkOnly ? 'noindex, nofollow' : locked ? 'noindex, follow' : 'index, follow',
      jsonLd,
      photoState: 'ok',
      reportLink: reportLinkHtml(site.operatorEmail?.trim() || site.contactEmail?.trim(), pageUrl),
      heading: name || exhibition.title,
      backUrl: exhibitionUrl,
      backLabel: exhibition.title,
      exhibitionUrl: exhibitionUrl + (media ? '#media-' + media.id : ''),
      exhibitionLabel: 'View full exhibition',
    }),
  )
}
