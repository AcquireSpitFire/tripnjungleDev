// Serve static pages (home, Exhibitions, About, Imprint, Privacy, …)
// from src/web/templates with absolute canonical/OG values and the menu (src/domain/sections.ts)
import { type Payload } from 'payload'

import { getPayloadClient } from '../backend/payload-client'
import { htmlResponse, renderTemplate } from './render-template'
import { jsonLdScript, ogImageValues } from './page'
import { navItemsHtml, sectionNotFound } from './section-pages'
import { isSectionShown, type SectionKey } from '../domain/sections'
import { SITE_DESCRIPTION, serverUrl } from '../shared/site-identity'
import { getSiteSettings, type SiteSettings } from '../services/site-settings'

type StaticPage = {
  template: string
  path: string
  title: string
  // If missing, the site description from the Site settings applies
  description?: string | ((settings: SiteSettings) => string)
  robots?: string
  // Cache-Control; default: public for 5 minutes (pages with something of one visitor: no-store)
  cache?: string
  // "summary" for text pages (small preview without the large image)
  twitterCard?: 'summary'
  jsonLd?: (base: string, description: string) => unknown
  // Additional placeholders, computed from the Site settings
  values?: (
    settings: SiteSettings,
    payload: Payload,
  ) => Record<string, string> | Promise<Record<string, string>>
  // The page belongs to this section (src/domain/sections.ts): 404 while it is switched off
  section?: SectionKey
}

export async function renderStaticPage(page: StaticPage): Promise<Response> {
  const payload = await getPayloadClient()
  const settings = await getSiteSettings(payload)

  if (page.section && !isSectionShown(settings, page.section)) {
    return sectionNotFound()
  }

  const base = serverUrl()
  const description =
    (typeof page.description === 'function' ? page.description(settings) : page.description) ||
    settings.siteDescription?.trim() ||
    SITE_DESCRIPTION
  const data = page.jsonLd?.(base, description)

  return htmlResponse(
    renderTemplate(page.template, {
      title: page.title,
      description,
      canonical: base + page.path,
      ...ogImageValues(),
      robots: page.robots || 'index, follow',
      ...(page.twitterCard ? { twitterCard: page.twitterCard } : {}),
      jsonLd: jsonLdScript(data),
      navItems: navItemsHtml(settings),
      ...((await page.values?.(settings, payload)) ?? {}),
    }),
    { cache: page.cache || 'public, s-maxage=300, stale-while-revalidate=86400' },
  )
}
