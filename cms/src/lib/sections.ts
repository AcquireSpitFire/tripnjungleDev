// The sections of the website (Exhibitions, Events, About, later Radio, Magazine, …): the ONE list
// in code. The menu, the sitemap and the tiles on the start page are built from it, combined with
// Site settings → Sections (shown on/off, order, teaser text and image).
//
// Add a section: see CONTRIBUTING.md → "Add a section".
//
// Server only. Visitors never see a switched-off section: it is not in the menu or the sitemap,
// and its pages answer 404 (sectionNotFound).
import type { Payload } from 'payload'

import type { Media, Site } from '../payload-types'
import { escapeHtml } from './render-template'
import { toId } from './visibility'

export type SectionKey = 'exhibitions' | 'events' | 'radio' | 'about'

export type SectionDefinition = {
  key: SectionKey
  // Main page of the section (menu link, start page tile)
  path: string
  // Name in the menu and on the tile
  label: string
  // Exhibitions are the heart of the site: they cannot be switched off
  alwaysShown?: boolean
  // Shown as long as Site settings say nothing about the section (new sections start switched off)
  shownByDefault: boolean
  // Priority in the sitemap
  priority: string
  // Further fixed pages of the section for the sitemap (not in the menu)
  morePages?: readonly string[]
  // false = no tile on the start page (still in the menu), e.g. About, which the footer links
  tile?: boolean
}

export const SECTIONS: readonly SectionDefinition[] = [
  {
    key: 'exhibitions',
    path: '/exhibitions',
    label: 'Exhibitions',
    alwaysShown: true,
    shownByDefault: true,
    priority: '0.8',
    morePages: ['/exhibitions?view=archive'],
  },
  { key: 'events', path: '/events', label: 'Events', shownByDefault: true, priority: '0.8' },
  // New in 4.2: hidden until it is switched on in Site settings → Sections
  { key: 'radio', path: '/radio', label: 'Radio', shownByDefault: false, priority: '0.7' },
  // No tile: the footer of every page links it already
  {
    key: 'about',
    path: '/about',
    label: 'About',
    shownByDefault: true,
    priority: '0.3',
    tile: false,
  },
]

export type SectionSettingsRow = NonNullable<Site['sections']>[number]

export type VisibleSection = SectionDefinition & {
  teaserText: string
  teaserImage: Media | null
  teaserImageId: number | string | null
}

type SectionSettings = Pick<Site, 'sections'> | null | undefined

function rowsOf(settings: SectionSettings): SectionSettingsRow[] {
  const known = new Set<string>(SECTIONS.map((section) => section.key))
  const seen = new Set<string>()

  // Unknown keys (a section removed from the code) and duplicates are ignored
  return (settings?.sections || []).filter((row) => {
    if (!row?.section || !known.has(row.section) || seen.has(row.section)) {
      return false
    }

    seen.add(row.section)

    return true
  })
}

function isShown(section: SectionDefinition, row: SectionSettingsRow | undefined): boolean {
  if (section.alwaysShown) {
    return true
  }

  return row ? row.shown !== false : section.shownByDefault
}

// The shown sections in their order: first those listed in Site settings (in that order), then
// the others in the order of SECTIONS
export function visibleSections(settings: SectionSettings): VisibleSection[] {
  const rows = rowsOf(settings)
  const rowOf = new Map(rows.map((row) => [row.section, row]))
  const ordered = [
    ...rows.map((row) => SECTIONS.find((section) => section.key === row.section)!),
    ...SECTIONS.filter((section) => !rowOf.has(section.key)),
  ]

  return ordered
    .filter((section) => isShown(section, rowOf.get(section.key)))
    .map((section) => {
      const row = rowOf.get(section.key)
      const image = row?.teaserImage

      return {
        ...section,
        teaserText: row?.teaserText?.trim() || '',
        teaserImage: image && typeof image === 'object' ? image : null,
        teaserImageId: toId(image),
      }
    })
}

export function isSectionShown(settings: SectionSettings, key: SectionKey): boolean {
  return visibleSections(settings).some((section) => section.key === key)
}

// Media ids used as teaser images of shown sections – they are public (src/lib/media-lock.ts)
export function teaserImageIds(settings: SectionSettings): (number | string)[] {
  return visibleSections(settings)
    .map((section) => section.teaserImageId)
    .filter((id): id is number | string => id !== null)
}

// <li> entries of the main menu (src/templates/partials/nav.html → {{{navItems}}})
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
