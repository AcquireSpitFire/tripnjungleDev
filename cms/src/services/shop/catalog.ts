// The offers of exhibitions as a visitor sees them: loads the exhibitions and applies the rules of
// src/domain/shop/offers.ts, so nothing locked or in planning can be bought.
import type { Payload } from 'payload'

import { offersOf, type Offer } from '../../domain/shop/offers'
import { serverUrl } from '../../shared/site-identity'
import { findPublicExhibitions } from '../public-exhibitions'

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
