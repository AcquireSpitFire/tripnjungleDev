// "/about": text and contact from Admin → Site settings → About
import { summarize } from '@/web/render-template'
import { renderStaticPage } from '@/web/static-page'
import { SITE_NAME } from '@/shared/site-identity'
import { html } from '@/shared/html'
import { htmlMailLink, htmlParagraphs } from '@/web/text-html'

export const dynamic = 'force-dynamic'

export async function GET() {
  return renderStaticPage({
    template: 'about.html',
    path: '/about',
    section: 'about',
    title: `About – ${SITE_NAME}`,
    // Its own description (not the one of the home page): the start of the About text
    description: (settings) =>
      summarize(settings.aboutText) ||
      `About ${SITE_NAME}: who is behind it and how to get in touch.`,
    values: (settings) => ({
      aboutText:
        htmlParagraphs(settings.aboutText) ||
        html`<p><mark>[About text – fill in under Admin → Site settings → About]</mark></p>`,
      contactEmail: htmlMailLink(settings.contactEmail, 'Contact e-mail'),
    }),
  })
}
