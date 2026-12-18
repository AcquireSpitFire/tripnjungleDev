// Prices of the shop: shipping zones, shipping costs, totals in cents and the VAT contained in a
// price. Every amount the buyer pays is computed with these functions on the server, from the shop
// settings (src/services/shop/settings.ts reads them from Site settings → Shop).
import type { Site } from '../../payload-types'
import { countryName } from './countries'

export const CURRENCY = 'eur'

export type ShippingZone = {
  name: string
  price: number
  freeFrom: number | null
  countries: string[]
  deliveryTime: string
}

export type ShopSettings = {
  // Switched on in the admin AND Stripe AND e-mail configured AND at least one shipping zone
  enabled: boolean
  shopEmail: string
  vatMode: 'smallBusiness' | 'included'
  vatRate: number
  // "incl. 20 % VAT" or "No VAT charged: small business exemption (§ 6 Abs. 1 Z 27 UStG)"
  vatNote: string
  zones: ShippingZone[]
  shopNote: string
  // Product safety (GPSR): manufacturer with postal and e-mail address, optional safety information
  manufacturer: string
  safetyInformation: string
  site: Site
}

// The zone of a country (first match), null if it is not shipped to
export function zoneFor(settings: ShopSettings, country: string): ShippingZone | null {
  return settings.zones.find((zone) => zone.countries.includes(country)) || null
}

// All countries with a zone, sorted by name, for the country choice in the cart
export function shippingCountries(settings: ShopSettings): { code: string; name: string }[] {
  return [...new Set(settings.zones.flatMap((zone) => zone.countries))]
    .map((code) => ({ code, name: countryName(code) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

export function shippingCost(zone: ShippingZone, subtotal: number): number {
  return zone.freeFrom !== null && subtotal >= zone.freeFrom ? 0 : zone.price
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100
}

// VAT contained in a gross amount (all prices are final prices)
export function containedVat(settings: ShopSettings, gross: number): number {
  if (settings.vatMode !== 'included' || settings.vatRate <= 0) {
    return 0
  }

  return roundMoney(gross - gross / (1 + settings.vatRate / 100))
}

export function toCents(value: number): number {
  return Math.round(value * 100)
}

export function formatMoney(value: number): string {
  return new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(value)
}
