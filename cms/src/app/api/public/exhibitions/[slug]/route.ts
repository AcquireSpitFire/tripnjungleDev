// GET /api/public/exhibitions/<slug>: one exhibition in page format (exhibition and photo page,
// intro – public/js/data.js loadExhibition). Asked for directly, a "locked with link" exhibition
// shows its content (src/domain/visibility.ts).
import { getPayloadClient } from '../../../../../backend/payload-client'
import { findPublicExhibitions } from '../../../../../services/public-exhibitions'
import { publicExhibition } from '../../../../../web/public-api'
import { answer, previewUser } from '../../answer'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  const { slug } = await params

  if (!/^[a-z0-9-]+$/i.test(slug)) {
    return answer({ error: 'Invalid id' }, null, 400)
  }

  const payload = await getPayloadClient()
  const user = await previewUser(request, payload)
  const [doc] = await findPublicExhibitions(
    payload,
    { slug: { equals: slug } },
    { previewUser: user },
  )

  return doc
    ? answer({ exhibition: publicExhibition(doc) }, user)
    : answer({ error: 'Not found' }, user, 404)
}
