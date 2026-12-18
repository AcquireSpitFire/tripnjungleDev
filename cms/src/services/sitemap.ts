// The entries of /sitemap.xml (src/app/sitemap.xml/route.ts, XML: src/web/sitemap-xml.ts): one
// source per kind of page, asked in the order of SITEMAP_SOURCES. A new kind of page (a section
// with its own documents) adds a source here instead of changing the route.
import type { Payload } from 'payload'

import type { Exhibition } from '../payload-types'
import { absolute, asMedia, imageUrl } from '../domain/media-url'
import { isSectionShown, visibleSections, type SectionKey } from '../domain/sections'
import { pickPath } from '../domain/song-months'
import { toId } from '../domain/visibility'
import { findAllPublicExhibitions } from './public-exhibitions'
import { findPublishedPicks } from './radio'
import { getSiteSettings, type SiteSettings } from './site-settings'

export type SitemapEntry = {
  loc: string
  lastmod?: string
  priority: string
  image?: string | null
}

export type SitemapContext = {
  payload: Payload
  // The absolute origin of the site ("https://…")
  base: string
  site: SiteSettings
  // All exhibitions visitors can see (loaded once, more than one source needs them)
  exhibitions: Exhibition[]
}

export type SitemapSource = {
  name: string
  // Only asked while this section is shown (src/domain/sections.ts)
  section?: SectionKey
  entries: (context: SitemapContext) => SitemapEntry[] | Promise<SitemapEntry[]>
}

// Home page and the shown sections only (src/domain/sections.ts, Site settings → Sections)
const sectionPages: SitemapSource = {
  name: 'sections',
  entries: ({ base, site }) => [
    { loc: base + '/', priority: '1.0' },
    ...visibleSections(site).flatMap((section) => [
      { loc: base + section.path, priority: section.priority },
      ...(section.morePages || []).map((path) => ({ loc: base + path, priority: '0.5' })),
    ]),
  ],
}

const legalPages: SitemapSource = {
  name: 'legal pages',
  entries: ({ base }) =>
    ['/imprint', '/privacy', '/terms', '/withdrawal'].map((path) => ({
      loc: base + path,
      priority: '0.1',
    })),
}

// Open exhibitions with their photo pages (targets of the QR codes; the photo as image entry –
// videos are no images)
const exhibitions: SitemapSource = {
  name: 'exhibitions',
  entries: ({ base, exhibitions }) =>
    exhibitions
      .filter((exhibition) => exhibition.locked === false)
      .flatMap((exhibition) => {
        const page = base + '/exhibition/' + encodeURIComponent(exhibition.slug)
        const lastmod = exhibition.updatedAt?.slice(0, 10)
        const photos = (exhibition.gallery || []).flatMap((row) => {
          const id = toId(row.file)

          return id === null
            ? []
            : [
                {
                  loc: `${page}/photo/${encodeURIComponent(String(id))}`,
                  lastmod,
                  priority: '0.5',
                  image: absolute(base, imageUrl(asMedia(row.file), 'large')),
                },
              ]
        })

        return [{ loc: page, lastmod, priority: '0.7' }, ...photos]
      }),
}

// Artist mini pages (artists with an external website only forward, so they are left out), and
// only pages with something on them: a text, a portrait or an exhibition visitors can see.
// Server side and only these fields: all profiles, without the visitor page-size limit
const artists: SitemapSource = {
  name: 'artists',
  entries: async ({ payload, base, exhibitions }) => {
    const credited = new Set(
      exhibitions.flatMap((exhibition) =>
        (exhibition.artists || [])
          .map(toId)
          .filter((id) => id !== null)
          .map(String),
      ),
    )
    const { docs } = await payload.find({
      collection: 'artists',
      where: { pageType: { equals: 'profile' } },
      depth: 0,
      pagination: false,
      overrideAccess: true,
      select: { slug: true, updatedAt: true, shortText: true, portrait: true },
    })

    return docs
      .filter(
        (artist) => artist.shortText?.trim() || artist.portrait || credited.has(String(artist.id)),
      )
      .map((artist) => ({
        loc: base + '/artist/' + encodeURIComponent(artist.slug),
        lastmod: artist.updatedAt?.slice(0, 10),
        priority: '0.4',
      }))
  },
}

// Songs of the month, each on its own page
const songPicks: SitemapSource = {
  name: 'songs of the month',
  section: 'radio',
  entries: async ({ payload, base }) =>
    (await findPublishedPicks(payload)).map((pick) => ({
      loc: base + pickPath(pick),
      lastmod: pick.updatedAt?.slice(0, 10),
      priority: '0.5',
      image: absolute(base, imageUrl(asMedia(pick.image), 'large')),
    })),
}

export const SITEMAP_SOURCES: readonly SitemapSource[] = [
  sectionPages,
  legalPages,
  exhibitions,
  artists,
  songPicks,
]

export async function findSitemapEntries(payload: Payload, base: string): Promise<SitemapEntry[]> {
  const exhibitionDocs = await findAllPublicExhibitions(payload)
  const site = await getSiteSettings(payload)
  const context = { payload, base, site, exhibitions: exhibitionDocs }
  const entries: SitemapEntry[] = []

  for (const source of SITEMAP_SOURCES) {
    if (!source.section || isSectionShown(site, source.section)) {
      entries.push(...(await source.entries(context)))
    }
  }

  return entries
}
