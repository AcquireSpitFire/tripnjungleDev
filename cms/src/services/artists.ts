// Artist profiles for the pages, loaded the way an anonymous visitor sees them: contact details
// only with consent (field access in src/backend/collections/Artists.ts).
import type { Payload } from 'payload'

import type { Artist, Exhibition } from '../payload-types'
import { findPublicExhibitions } from './public-exhibitions'

export async function findArtistBySlug(payload: Payload, slug: string): Promise<Artist | null> {
  const { docs } = await payload.find({
    collection: 'artists',
    where: { slug: { equals: slug } },
    depth: 1,
    limit: 1,
    overrideAccess: false,
  })

  return docs[0] || null
}

// The open exhibitions an artist is credited in (the artist page lists and links them)
export async function findOpenExhibitionsOf(
  payload: Payload,
  artist: Artist,
): Promise<Exhibition[]> {
  const exhibitions = await findPublicExhibitions(payload, { artists: { in: [artist.id] } })

  return exhibitions.filter((exhibition) => exhibition.locked === false)
}
