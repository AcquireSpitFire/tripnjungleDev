// "/radio" – the song of the month (the newest published pick) with its text and reference songs,
// the playlists and all earlier songs (src/web/radio.ts → src/web/templates/radio.html).
// Section "radio" (src/domain/sections.ts): 404 while it is switched off.
import { findPublishedPicks, getRadioSettings } from '@/services/radio'
import { radioPageValues } from '@/web/radio'
import { renderStaticPage } from '@/web/static-page'
import { SITE_NAME, serverUrl } from '@/shared/site-identity'

export const dynamic = 'force-dynamic'

export async function GET() {
  return renderStaticPage({
    template: 'radio.html',
    path: '/radio',
    section: 'radio',
    title: `Radio – ${SITE_NAME}`,
    description: `Song of the month on ${SITE_NAME} radio: one song a month, taken apart – originals, samples and versions.`,
    values: async (_settings, payload) => {
      const [settings, picks] = await Promise.all([
        getRadioSettings(payload),
        findPublishedPicks(payload),
      ])

      return radioPageValues(settings, picks[0] || null, picks.slice(1), serverUrl(), false)
    },
  })
}
