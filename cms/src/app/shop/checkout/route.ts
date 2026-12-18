// POST /shop/checkout { items, country, accepted } → { url } of the Stripe payment page.
// "accepted" must be true: the buyer ticked "terms and refund policy" in the cart. Holds the copies (order "pending") and opens Stripe Checkout, see src/services/shop/checkout.ts.
// Rate limited per IP address in src/proxy.ts; at most 2 running checkouts with limited copies per
// connection (src/services/shop/hold.ts).
import { getPayloadClient } from '@/backend/payload-client'
import { clientAddress } from '@/lib/client-address'
import { errorJson, json } from '@/shared/http'
import { parseCartItems } from '@/services/shop/catalog'
import { createCheckout } from '@/services/shop/checkout'
import { isCountryCode } from '@/domain/shop/countries'
import { holdKeyFor } from '@/services/shop/hold'
import { shopPost } from '@/lib/shop/route'
import { getShopSettings } from '@/services/shop/settings'
import { serverUrl } from '@/shared/site-identity'

export const dynamic = 'force-dynamic'

export const POST = shopPost(async (body, request) => {
  if (body.accepted !== true) {
    return errorJson('Please accept the terms and conditions and the refund policy.', 400)
  }

  const items = parseCartItems(body.items)

  if (!items || !items.length) {
    return errorJson('Your cart is empty.', 400)
  }

  if (!isCountryCode(body.country)) {
    return errorJson('Choose the country of delivery.', 400)
  }

  const payload = await getPayloadClient()
  const settings = await getShopSettings(payload)

  if (!settings.enabled) {
    return errorJson('The shop is closed at the moment.', 503)
  }

  const holdKey = holdKeyFor(payload.secret, clientAddress(request.headers))
  const result = await createCheckout(payload, settings, items, body.country, serverUrl(), holdKey)

  return 'url' in result
    ? json({ url: result.url })
    : errorJson(result.error, 409, { quote: result.quote })
})
