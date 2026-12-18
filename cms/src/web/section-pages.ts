// The sections (src/domain/sections.ts) on the pages: the menu of every page and the 404 of a
// switched-off section.
import type { Payload } from 'payload'

import { escapeHtml } from '../shared/html'
import {
  isSectionShown,
  visibleSections,
  type SectionKey,
  type SectionSettings,
} from '../domain/sections'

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
  const site = await payload.findGlobal({ slug: 'site', depth: 0, overrideAccess: true })

  return { navItems: navItemsHtml(site) }
}

// The same for the main page of a section: null while the section is switched off (→ 404)
export async function sectionPageValues(
  payload: Payload,
  key: SectionKey,
): Promise<{ navItems: string } | null> {
  const site = await payload.findGlobal({ slug: 'site', depth: 0, overrideAccess: true })

  return isSectionShown(site, key) ? { navItems: navItemsHtml(site) } : null
}

// 404 page for a switched-off section
export function sectionNotFound(): Response {
  return new Response('Not found', {
    status: 404,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })
}
