// POST /shop/quote { items: [{ exhibition, photo, print, quantity }], country }
// Current details, copies left, shipping and totals for the cart page (public/js/pages/cart.js).
// Reserves nothing; the checkout calculates everything again.
import { getPayloadClient } from '@/backend/payload-client'
import { errorJson, json } from '@/shared/http'
import { parseCartItems } from '@/domain/shop/offers'
import { quoteCart } from '@/services/shop/checkout'
import { isCountryCode } from '@/domain/shop/countries'
import { shopPost } from '@/web/shop-post'
import { getShopSettings } from '@/services/shop/settings'

export const dynamic = 'force-dynamic'

export const POST = shopPost(async (body) => {
  const items = parseCartItems(body.items)

  if (!items) {
    return errorJson('Invalid cart', 400)
  }

  const payload = await getPayloadClient()
  const settings = await getShopSettings(payload)

  return json(
    await quoteCart(payload, settings, items, isCountryCode(body.country) ? body.country : null),
  )
})
