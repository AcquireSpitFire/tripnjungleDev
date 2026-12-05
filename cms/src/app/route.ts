// "/" – home page (the hub) from src/templates/index.html: the top (poster of what comes next and/or
// the song of the month), "Coming up" and the section tiles, all from the server (src/lib/hub.ts)
import { comingUpHtml, findComingUp, sectionTilesHtml, topOfPageHtml } from '@/lib/hub'
import { findCurrentPick, radioFeatureHtml } from '@/lib/radio'
import { isSectionShown } from '@/lib/sections'
import { renderStaticPage } from '@/lib/static-page'
import { SITE_NAME } from '@/lib/site-identity'

export const dynamic = 'force-dynamic'

export async function GET() {
  return renderStaticPage({
    template: 'index.html',
    path: '/',
    title: `${SITE_NAME} – Photo & video exhibitions`,
    values: async (settings, payload) => {
      const [items, sectionTiles, pick] = await Promise.all([
        findComingUp(payload, settings),
        sectionTilesHtml(payload, settings),
        isSectionShown(settings, 'radio') ? findCurrentPick(payload) : Promise.resolve(null),
      ])
      const top = topOfPageHtml(items, pick ? (atTop) => radioFeatureHtml(pick, atTop) : null)

      return {
        frontPoster: top.html,
        comingUp: comingUpHtml(items, top.item, isSectionShown(settings, 'events')),
        sectionTiles,
      }
    },
    // Description: Site settings → Site description, otherwise the default text
    jsonLd: (base, description) => ({
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite',
          '@id': base + '/#website',
          name: SITE_NAME,
          url: base + '/',
          description,
          inLanguage: 'en',
        },
        {
          '@type': 'Organization',
          '@id': base + '/#organization',
          name: SITE_NAME,
          url: base + '/',
          logo: base + '/favicon.svg',
        },
      ],
    }),
  })
}
