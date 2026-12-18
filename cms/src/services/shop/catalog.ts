// The offers of exhibitions as a visitor sees them: loads the exhibitions and applies the rules of
// src/domain/shop/offers.ts, so nothing locked or in planning can be bought.
import type { Payload } from 'payload'

import type { Exhibition } from '../../payload-types'
import { offersOf, type Offer } from '../../domain/shop/offers'
import { serverUrl } from '../../shared/site-identity'
import { findPublicExhibitions } from '../public-exhibitions'
import { getShopSettings } from './settings'
import { countTaken } from './stock'

// The offers of some exhibitions (by ID = slug), each exhibition loaded once
export async function findOffers(payload: Payload, slugs: string[]): Promise<Map<string, Offer>> {
  const base = serverUrl()
  const offers = new Map<string, Offer>()

  for (const slug of new Set(slugs)) {
    const [exhibition] = await findPublicExhibitions(payload, { slug: { equals: slug } })

    for (const offer of exhibition ? offersOf(exhibition, base) : []) {
      offers.set(offer.key, offer)
    }
  }

  return offers
}

// The prints of one photo with a fixed price and the copies taken of them – none while the shop is
// closed (the photo page lists them as products in its JSON-LD)
export async function findPhotoPrints(
  payload: Payload,
  exhibition: Exhibition,
  mediaId: string,
): Promise<{ offers: Offer[]; taken: Map<string, number> }> {
  const settings = await getShopSettings(payload)

  if (!settings.enabled) {
    return { offers: [], taken: new Map() }
  }

  const offers = offersOf(exhibition, serverUrl()).filter(
    (offer) => offer.mediaId === mediaId && offer.pricing === 'fixed' && offer.price !== null,
  )
  const taken = await countTaken(
    payload,
    offers.map((offer) => offer.printId),
  )

  return { offers, taken }
}
