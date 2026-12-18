// GET /api/public/exhibitions: all exhibitions a visitor sees, sorted by date, in page format
// (lists, start page, archive – public/js/data.js loadExhibitions)
import { getPayloadClient } from '../../../../backend/payload-client'
import { findPublicExhibitions } from '../../../../services/public-exhibitions'
import { publicExhibition } from '../../../../web/public-api'
import { answer, previewUser } from '../answer'

export async function GET(request: Request): Promise<Response> {
  const payload = await getPayloadClient()
  const user = await previewUser(request, payload)
  const docs = await findPublicExhibitions(payload, undefined, { previewUser: user })

  return answer({ exhibitions: docs.map(publicExhibition) }, user)
}
