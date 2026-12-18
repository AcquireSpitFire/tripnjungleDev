// /events: serves src/web/templates/events.html with JSON-LD of everything that is coming up – the
// published events (src/backend/collections/Events.ts) and the upcoming exhibitions, sorted by date.
// The list itself is rendered by public/js/events.js.
// Section "events" (src/domain/sections.ts): 404 while it is switched off.
import { getPayloadClient } from '@/backend/payload-client'
import { findUpcomingEvents } from '@/services/events'
import { htmlResponse, renderTemplate } from '@/web/render-template'
import { sectionNotFound, sectionPageValues } from '@/web/section-pages'
import { jsonLdScript, ogImageValues } from '@/web/page'
import { findPublicExhibitions } from '@/services/public-exhibitions'
import { hasUpcomingDate } from '@/domain/exhibitions'
import { eventItemJsonLd, eventJsonLd } from '@/web/seo'
import { SITE_NAME, serverUrl } from '@/shared/site-identity'

export const dynamic = 'force-dynamic'

export async function GET() {
  const payload = await getPayloadClient()
  const nav = await sectionPageValues(payload, 'events')

  if (!nav) {
    return sectionNotFound()
  }

  const base = serverUrl()
  const [exhibitions, events] = await Promise.all([
    findPublicExhibitions(payload),
    findUpcomingEvents(payload),
  ])
  const items = [
    ...exhibitions
      .filter((exhibition) => hasUpcomingDate(exhibition))
      .map((exhibition) => ({ date: exhibition.date || '', data: eventJsonLd(exhibition, base) })),
    ...events.map((event) => ({ date: event.date, data: eventItemJsonLd(event, base) })),
  ].sort((a, b) => a.date.localeCompare(b.date))

  const jsonLd = items.length
    ? jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Upcoming events – ' + SITE_NAME,
        itemListElement: items.map((item, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          item: { '@context': 'https://schema.org', ...item.data },
        })),
      })
    : ''

  return htmlResponse(
    renderTemplate('events.html', {
      ...nav,
      title: `Events – ${SITE_NAME}`,
      description: `Upcoming ${SITE_NAME} events: exhibitions, parties, premieres, releases – posters, dates, times and locations.`,
      robots: 'index, follow',
      canonical: base + '/events',
      ...ogImageValues(),
      jsonLd,
    }),
  )
}
