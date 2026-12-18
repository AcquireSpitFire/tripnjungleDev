// The sections (src/domain/sections.ts) on the pages: the menu of every page and the 404 of a
// switched-off section.
import type { Payload } from 'payload'

import { getPayloadClient } from '../backend/payload-client'
import { escapeHtml } from '../shared/html'
import {
  isSectionShown,
  visibleSections,
  type SectionKey,
  type SectionSettings,
} from '../domain/sections'
import { getSiteSettings } from '../services/site-settings'

// <li> entries of the main menu (src/web/templates/partials/nav.html → {{{navItems}}})
export function navItemsHtml(settings: SectionSettings): string {
  const links = [{ path: '/', label: 'Home' }, ...visibleSections(settings)]

  return links
    .map((link) => `<li><a href="${escapeHtml(link.path)}">${escapeHtml(link.label)}</a></li>`)
    .join('\n\t\t\t\t')
}

// The values every page needs for the shared partials (menu). Routes that render a template
// themselves pass these on: renderTemplate(name, { ...(await sectionValues(payload)), … })
export async function sectionValues(payload: Payload): Promise<{ navItems: string }> {
  const site = await getSiteSettings(payload)

  return { navItems: navItemsHtml(site) }
}

// The same for the main page of a section: null while the section is switched off (→ 404)
export async function sectionPageValues(
  payload: Payload,
  key: SectionKey,
): Promise<{ navItems: string } | null> {
  const site = await getSiteSettings(payload)

  return isSectionShown(site, key) ? { navItems: navItemsHtml(site) } : null
}

// 404 page for a switched-off section
export function sectionNotFound(): Response {
  return new Response('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}

// A route handler of a section: 404 while the section is switched off, otherwise the handler
// gets the Payload client and the menu values.
//   export const GET = sectionRoute('radio', async ({ payload, nav }, request, { params }) => …)
export function sectionRoute<Context = unknown>(
  key: SectionKey,
  handler: (
    page: { payload: Payload; nav: { navItems: string } },
    request: Request,
    context: Context,
  ) => Promise<Response>,
): (request: Request, context: Context) => Promise<Response> {
  return async (request, context) => {
    const payload = await getPayloadClient()
    const nav = await sectionPageValues(payload, key)

    return nav ? handler({ payload, nav }, request, context) : sectionNotFound()
  }
}
