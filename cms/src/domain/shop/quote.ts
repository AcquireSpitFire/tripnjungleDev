// The quote of a cart: every item with its current details, copies left and problems, shipping for
// the chosen country, totals and VAT, and the one message that keeps the checkout closed. Pure: the
// offers and the copies held come in (src/services/shop/checkout.ts loads them), so the cart page
// and the checkout always calculate the same way.
import { countryName, isEuCountry } from './countries'
import { cartItemKey, copiesLeft, type CartItemInput, type Offer } from './offers'
import {
  containedVat,
  roundMoney,
  shippingCost,
  shippingCountries,
  zoneFor,
  type ShopSettings,
} from './pricing'

export type QuoteLine = Omit<Offer, 'exhibitionId' | 'copies'> & {
  quantity: number
  left: number | null
  lineTotal: number
  problem: string | null
}

export type Quote = {
  lines: QuoteLine[]
  // Cart items that no longer exist (removed, locked, set to "No price")
  missing: string[]
  country: string | null
  countryName: string
  countries: { code: string; name: string }[]
  zone: string | null
  deliveryTime: string
  // Delivery outside the EU: import duties and taxes may apply (empty inside the EU)
  customsNote: string
  subtotal: number
  shipping: number | null
  total: number | null
  vatNote: string
  vatAmount: number
  ok: boolean
  message: string | null
}

// Shown in the cart and on the Stripe page for deliveries outside the EU
export const CUSTOMS_NOTE =
  'Delivery outside the EU: import duties, taxes and customs fees of the country of delivery may apply; they are not included in the price and are paid by the buyer.'

// TJ-2026-00012: year of the order and its id
export function formatOrderNumber(id: number | string, createdAt?: string | null): string {
  const year = (createdAt ? new Date(createdAt) : new Date()).getFullYear()

  return `TJ-${year}-${String(id).padStart(5, '0')}`
}

// Why an item cannot be ordered as it is (null = it can)
export function lineProblem(offer: Offer, left: number | null, quantity: number): string | null {
  if (offer.pricing !== 'fixed' || offer.price === null) {
    return 'Price on request – this print cannot be ordered online.'
  }

  if (left !== null && left < 1) {
    return 'Sold out.'
  }

  if (left !== null && quantity > left) {
    return left === 1 ? 'Only 1 copy left.' : `Only ${left} copies left.`
  }

  return null
}

// The first reason the checkout stays closed, in this order (null = it may start)
function quoteMessage(input: {
  enabled: boolean
  lines: QuoteLine[]
  country: string | null
  zoneFound: boolean
}): string | null {
  if (!input.enabled) {
    return 'The shop is closed at the moment.'
  }

  if (!input.lines.length) {
    return 'Your cart is empty.'
  }

  if (!input.country) {
    return 'Choose the country of delivery.'
  }

  if (!input.zoneFound) {
    return 'Sorry, we do not ship to this country.'
  }

  return input.lines.some((line) => line.problem) ? 'Please check the marked items.' : null
}

export function priceQuote(input: {
  settings: ShopSettings
  items: CartItemInput[]
  // Offers by key (findOffers); items without one are "missing"
  offers: Map<string, Offer>
  // Copies held per print id (countTaken)
  taken: Map<string, number>
  country: string | null
}): Quote {
  const { settings, items, offers, taken, country } = input
  const lines: QuoteLine[] = items
    .filter((item) => offers.has(cartItemKey(item)))
    .map((item) => {
      const offer = offers.get(cartItemKey(item))!
      const left = copiesLeft(offer, taken)
      const { exhibitionId, copies, ...visible } = offer

      return {
        ...visible,
        quantity: item.quantity,
        left,
        lineTotal: roundMoney((offer.price ?? 0) * item.quantity),
        problem: lineProblem(offer, left, item.quantity),
      }
    })

  const subtotal = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0))
  const zone = country ? zoneFor(settings, country) : null
  const shipping = zone ? shippingCost(zone, subtotal) : null
  const total = shipping === null ? null : roundMoney(subtotal + shipping)
  const message = quoteMessage({ enabled: settings.enabled, lines, country, zoneFound: !!zone })

  return {
    lines,
    missing: items.filter((item) => !offers.has(cartItemKey(item))).map(cartItemKey),
    country: zone ? country : null,
    countryName: country ? countryName(country) : '',
    countries: shippingCountries(settings),
    zone: zone?.name ?? null,
    deliveryTime: zone?.deliveryTime ?? '',
    customsNote: zone && country && !isEuCountry(country) ? CUSTOMS_NOTE : '',
    subtotal,
    shipping,
    total,
    vatNote: settings.vatNote,
    vatAmount: total === null ? 0 : containedVat(settings, total),
    ok: message === null,
    message,
  }
}
