// /sitemap.xml: home page, lists, legal pages, all public exhibitions with their photo pages (with
// the photo as image entry – videos are no images), the artist pages that have content and the
// songs of the month while the radio is shown.
import { getPayloadClient } from '@/backend/payload-client'
import { escapeHtml } from '@/shared/html'
import { absolute, asMedia, imageUrl } from '@/domain/media-url'
import { findAllPublicExhibitions } from '@/services/public-exhibitions'
import { findPublishedPicks } from '@/services/radio'
import { pickPath } from '@/domain/song-months'
import { isSectionShown, visibleSections } from '@/domain/sections'
import { serverUrl } from '@/shared/site-identity'
import { toId } from '@/domain/visibility'
import { getSiteSettings } from '@/services/site-settings'

export const dynamic = 'force-dynamic'

type Entry = { loc: string; lastmod?: string; priority: string; image?: string | null }

export async function GET() {
  const payload = await getPayloadClient()
  const base = serverUrl()
  const exhibitions = await findAllPublicExhibitions(payload)

  const site = await getSiteSettings(payload)

  const entries: Entry[] = [
    { loc: base + '/', priority: '1.0' },
    // The shown sections only (src/domain/sections.ts, Site settings → Sections)
    ...visibleSections(site).flatMap((section) => [
      { loc: base + section.path, priority: section.priority },
      ...(section.morePages || []).map((path) => ({ loc: base + path, priority: '0.5' })),
    ]),
    { loc: base + '/imprint', priority: '0.1' },
    { loc: base + '/privacy', priority: '0.1' },
    { loc: base + '/terms', priority: '0.1' },
    { loc: base + '/withdrawal', priority: '0.1' },
  ]
  // Artists credited in an exhibition that visitors can see
  const credited = new Set<string>()

  for (const exhibition of exhibitions) {
    for (const artist of exhibition.artists || []) {
      const id = toId(artist)

      if (id !== null) {
        credited.add(String(id))
      }
    }

    if (exhibition.locked !== false) {
      continue
    }

    const page = base + '/exhibition/' + encodeURIComponent(exhibition.slug)
    const lastmod = exhibition.updatedAt?.slice(0, 10)

    entries.push({ loc: page, lastmod, priority: '0.7' })

    // Photo pages (targets of the QR codes)
    for (const row of exhibition.gallery || []) {
      const media = asMedia(row.file)
      const id = toId(row.file)

      if (id !== null) {
        entries.push({
          loc: `${page}/photo/${encodeURIComponent(String(id))}`,
          lastmod,
          priority: '0.5',
          image: absolute(base, imageUrl(media, 'large')),
        })
      }
    }
  }

  // Artist mini pages (artists with an external website only forward, so they are left out),
  // and only pages with something on them: a text, a portrait or a visible exhibition.
  // Server side and only these fields: all profiles, without the visitor page-size limit
  const { docs: artists } = await payload.find({
    collection: 'artists',
    where: { pageType: { equals: 'profile' } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: { slug: true, updatedAt: true, shortText: true, portrait: true },
  })

  for (const artist of artists) {
    if (!artist.shortText?.trim() && !artist.portrait && !credited.has(String(artist.id))) {
      continue
    }

    entries.push({
      loc: base + '/artist/' + encodeURIComponent(artist.slug),
      lastmod: artist.updatedAt?.slice(0, 10),
      priority: '0.4',
    })
  }

  // Songs of the month, each on its own page – while the radio is shown
  if (isSectionShown(site, 'radio')) {
    for (const pick of await findPublishedPicks(payload)) {
      entries.push({
        loc: base + pickPath(pick),
        lastmod: pick.updatedAt?.slice(0, 10),
        priority: '0.5',
        image: absolute(base, imageUrl(asMedia(pick.image), 'large')),
      })
    }
  }

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n' +
    entries
      .map(
        (entry) =>
          `  <url><loc>${escapeHtml(entry.loc)}</loc>` +
          (entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : '') +
          `<priority>${entry.priority}</priority>` +
          (entry.image
            ? `<image:image><image:loc>${escapeHtml(entry.image)}</image:loc></image:image>`
            : '') +
          '</url>',
      )
      .join('\n') +
    '\n</urlset>\n'

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
