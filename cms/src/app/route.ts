// "/" – home page (the hub) from src/web/templates/index.html: the top (poster of what comes next and/or
// the radio: song of the month, in a quiet time also the playlists), "Coming up" and the section
// tiles, all from the server (src/web/hub.ts, src/web/radio.ts)
import { findComingUp } from '@/services/coming-up'
import { findSectionTiles } from '@/services/sections'
import { comingUpHtml, sectionTilesHtml, topOfPageHtml } from '@/web/hub'
import { findCurrentPick, getRadioSettings } from '@/services/radio'
import { radioBlockHtml } from '@/web/radio'
import { isSectionShown } from '@/domain/sections'
import { renderStaticPage } from '@/web/static-page'
import { SITE_NAME } from '@/shared/site-identity'

export const dynamic = 'force-dynamic'

export async function GET() {
  return renderStaticPage({
    template: 'index.html',
    path: '/',
    title: `${SITE_NAME} – Photo & video exhibitions`,
    values: async (settings, payload) => {
      const radioShown = isSectionShown(settings, 'radio')
      const [items, tiles, pick, radioSettings] = await Promise.all([
        findComingUp(payload, settings),
        findSectionTiles(payload, settings),
        radioShown ? findCurrentPick(payload) : Promise.resolve(null),
        radioShown ? getRadioSettings(payload) : Promise.resolve(null),
      ])
      const top = topOfPageHtml(
        items,
        radioShown ? (place) => radioBlockHtml(pick, radioSettings, place) : null,
      )

      return {
        frontPoster: top.html || '',
        comingUp: comingUpHtml(items, top.item, isSectionShown(settings, 'events')) || '',
        sectionTiles: sectionTilesHtml(tiles.sections, tiles.images),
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
