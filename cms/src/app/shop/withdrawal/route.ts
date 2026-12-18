// POST /shop/withdrawal { name, orderNumber, email, statement } → { ok, received } or { error }
// The withdrawal function as JSON for public/js/pages/withdrawal-form.js; the logic is in
// src/services/shop/withdrawal.ts (the same form also works without JavaScript: POST /withdrawal).
import { getPayloadClient } from '@/backend/payload-client'
import { errorJson, json } from '@/shared/http'
import { shopPost } from '@/web/shop-post'
import { recordWithdrawal } from '@/services/shop/withdrawal'

export const dynamic = 'force-dynamic'

export const POST = shopPost(async (body) => {
  const result = await recordWithdrawal(await getPayloadClient(), body)

  return result.ok
    ? json({ ok: true, received: result.received, ...(result.note ? { note: result.note } : {}) })
    : errorJson(result.error, result.status)
})
