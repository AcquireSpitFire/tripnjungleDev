// "/radio/<month>" (e.g. /radio/2026-12) – one song of the month on its own page, for sharing,
// with all other songs below it. 404 for an unknown or unpublished month and while the section
// "radio" is switched off.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { isMonth } from '@/collections/SongPicks'
import { ogImageValues } from '@/lib/page'
import { findPublishedPicks, getRadioSettings, monthLabel, radioPageValues } from '@/lib/radio'
import { htmlResponse, renderTemplate, summarize } from '@/lib/render-template'
import { sectionNotFound, sectionPageValues } from '@/lib/sections'
import { SITE_NAME, serverUrl } from '@/lib/site-identity'

export const dynamic = 'force-dynamic'

export async function GET(_request: Request, { params }: { params: Promise<{ month: string }> }) {
  const { month } = await params
  const payload = await getPayload({ config: configPromise })
  const nav = await sectionPageValues(payload, 'radio')

  if (!nav) {
    return sectionNotFound()
  }

  const base = serverUrl()
  const [settings, picks] = await Promise.all([
    getRadioSettings(payload),
    findPublishedPicks(payload),
  ])
  const pick = isMonth(month) ? picks.find((entry) => entry.month === month) : undefined

  if (!pick) {
    return htmlResponse(
      renderTemplate('radio.html', {
        ...nav,
        title: `Song not found – ${SITE_NAME}`,
        description: `Song of the month on ${SITE_NAME} radio.`,
        canonical: base + '/radio',
        ...ogImageValues(),
        robots: 'noindex',
        ...radioPageValues(settings, null, picks, base, true),
        songHtml: '<p class="radio_empty">There is no song of the month for this month (yet).</p>',
      }),
      { status: 404, cache: 'no-store' },
    )
  }

  return htmlResponse(
    renderTemplate('radio.html', {
      ...nav,
      ogType: 'music.song',
      title: `${pick.title} – ${pick.artist} · Song of the month ${monthLabel(pick.month)} – ${SITE_NAME}`,
      description:
        summarize(pick.text) ||
        `${pick.title} by ${pick.artist}: the ${SITE_NAME} song of the month ${monthLabel(pick.month)}.`,
      canonical: `${base}/radio/${pick.month}`,
      robots: 'index, follow',
      ...ogImageValues(),
      ...radioPageValues(
        settings,
        pick,
        picks.filter((entry) => entry !== pick),
        base,
        true,
      ),
    }),
    { cache: 'public, s-maxage=300, stale-while-revalidate=86400' },
  )
}
