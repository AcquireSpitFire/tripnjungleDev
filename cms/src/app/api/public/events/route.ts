// GET /api/public/events?from=YYYY-MM-DD: published events still to come or still running on that
// day, earliest first, in page format (events page, archive – public/js/data.js
// loadUpcomingEvents). The browser sends the visitor's own day; without it, today in Vienna.
import { getPayloadClient } from '../../../../backend/payload-client'
import { findUpcomingEvents } from '../../../../services/events'
import { publicEvent } from '../../../../web/public-api'
import { answer, previewUser } from '../answer'

export async function GET(request: Request): Promise<Response> {
  const from = new URL(request.url).searchParams.get('from') || ''
  const payload = await getPayloadClient()
  const user = await previewUser(request, payload)
  const docs = await findUpcomingEvents(payload, 100, {
    from: /^\d{4}-\d{2}-\d{2}$/.test(from) ? from : undefined,
    previewUser: user,
  })

  return answer({ events: docs.map(publicEvent) }, user)
}
