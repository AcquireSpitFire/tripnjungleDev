// /sitemap.xml: home page, the shown sections, legal pages, all open exhibitions with their photo
// pages, the artist pages that have content and the songs of the month while the radio is shown.
// Which pages: the sources in src/services/sitemap.ts.
import { getPayloadClient } from '@/backend/payload-client'
import { findSitemapEntries } from '@/services/sitemap'
import { serverUrl } from '@/shared/site-identity'
import { sitemapXml } from '@/web/sitemap-xml'

export const dynamic = 'force-dynamic'

export async function GET() {
  const payload = await getPayloadClient()
  const entries = await findSitemapEntries(payload, serverUrl())

  return new Response(sitemapXml(entries), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  })
}
