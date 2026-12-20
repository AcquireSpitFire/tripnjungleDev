// The sections of the website (Exhibitions, Events, About, later Radio, Magazine, …): the ONE list
// in code. The menu, the sitemap and the tiles on the start page are built from it, combined with
// Site settings → Sections (shown on/off, order, teaser text and image).
//
// Add a section: see docs/CONTRIBUTING.md → "Add a section".
//
// Server only. Visitors never see a switched-off section: it is not in the menu or the sitemap,
// and its pages answer 404 (sectionNotFound in src/web/section-pages.ts).
import type { Media, Site } from '../payload-types'
import { toId } from './visibility'

type SectionDefinitionOf<Key extends string> = {
  key: Key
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

const SECTION_LIST = [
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
] as const satisfies readonly SectionDefinitionOf<string>[]

// The keys come from the list above – one place to add a section
export type SectionKey = (typeof SECTION_LIST)[number]['key']

export type SectionDefinition = SectionDefinitionOf<SectionKey>

export const SECTIONS: readonly SectionDefinition[] = SECTION_LIST

// The select of Site settings → Sections (src/backend/globals/site/sections.ts) offers exactly these
// keys; after adding one, "npm run generate:types" makes this line compile again
type SiteSectionKey = NonNullable<Site['sections']>[number]['section']
export const SECTION_KEYS_MATCH_SITE_SETTINGS: [SectionKey] extends [SiteSectionKey]
  ? [SiteSectionKey] extends [SectionKey]
    ? true
    : never
  : never = true

export type SectionSettingsRow = NonNullable<Site['sections']>[number]

export type VisibleSection = SectionDefinition & {
  teaserText: string
  teaserImage: Media | null
  teaserImageId: number | string | null
}

export type SectionSettings = Pick<Site, 'sections'> | null | undefined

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

// Media ids used as teaser images of shown sections – they are public (src/backend/media-lock/sync.ts)
export function teaserImageIds(settings: SectionSettings): (number | string)[] {
  return visibleSections(settings)
    .map((section) => section.teaserImageId)
    .filter((id): id is number | string => id !== null)
}
