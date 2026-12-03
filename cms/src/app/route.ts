// "/" – home page (the hub) from src/templates/index.html: poster of what comes next and
// "Coming up" from the server (src/lib/hub.ts), the slideshow in the browser (public/js/script.js)
import { comingUpHtml, findComingUp, frontPosterHtml } from '@/lib/hub'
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
      const items = await findComingUp(payload, settings)
      const front = frontPosterHtml(items)

      return {
        frontPoster: front.html,
        comingUp: comingUpHtml(items, front.item, isSectionShown(settings, 'events')),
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
