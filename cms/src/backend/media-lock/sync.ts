// Keeps the "locked" flag of media in sync with the exhibitions that use them – and "forSale"
// and "watermarkKey" (saleState in ./sale.ts, src/services/watermark.ts).
//
// A medium is public (locked: false) as soon as ANY exhibition makes it public:
//   - as a poster of an exhibition that is not in "planning"
//   - as gallery item (the cover is one of them) of an exhibition whose content is open
//     (public or locked with link, not in planning)
// or as the portrait of an artist profile, as the poster of a published event, as the image of a
// published song of the month, or as the teaser image of a shown section (Site settings →
// Sections, src/domain/sections.ts).
// Otherwise it is locked. Without login the API and the file route only
// deliver media with locked: false (see src/backend/collections/Media.ts).
//
// Computing it from all exhibitions (instead of only the one just saved) means
// that using the same image in two exhibitions, or removing an image from an
// exhibition, always ends in the right state.
import type { PayloadRequest } from 'payload'

import { teaserImageIds } from '../../domain/sections'
import { isSellableMedia } from '../../domain/shop/offers'
import { contentIsOpen, getRelease, toId } from '../../domain/visibility'
import { eventPosterIds, songPickImageIds, type Id } from './media-ids'
import { saleState } from './sale'

export async function syncMediaLocks(req: PayloadRequest, mediaIds: Iterable<Id>): Promise<void> {
  const ids = [...new Set([...mediaIds].map(String))]

  if (!ids.length) {
    return
  }

  const { docs: exhibitions } = await req.payload.find({
    collection: 'exhibitions',
    where: {
      or: [{ posters: { in: ids } }, { 'gallery.file': { in: ids } }],
    },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })

  const open = new Set<string>()

  for (const exhibition of exhibitions) {
    if (getRelease(exhibition) !== 'planning') {
      for (const poster of exhibition.posters || []) {
        const id = toId(poster)

        if (id !== null) {
          open.add(String(id))
        }
      }
    }

    if (contentIsOpen(exhibition)) {
      for (const ref of [...(exhibition.gallery || []).map((row) => row.file)]) {
        const id = toId(ref)

        if (id !== null) {
          open.add(String(id))
        }
      }
    }
  }

  const { docs: artists } = await req.payload.find({
    collection: 'artists',
    where: { portrait: { in: ids } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })

  for (const artist of artists) {
    const id = toId(artist.portrait)

    if (id !== null) {
      open.add(String(id))
    }
  }

  // Posters of published events (src/backend/collections/Events.ts)
  const { docs: events } = await req.payload.find({
    collection: 'events',
    where: { and: [{ posters: { in: ids } }, { status: { equals: 'published' } }] },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })

  for (const event of events) {
    for (const id of eventPosterIds(event)) {
      open.add(String(id))
    }
  }

  // Images of published songs of the month (src/backend/collections/SongPicks.ts)
  const { docs: picks } = await req.payload.find({
    collection: 'song-picks',
    where: { and: [{ image: { in: ids } }, { status: { equals: 'published' } }] },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })

  for (const pick of picks) {
    for (const id of songPickImageIds(pick)) {
      open.add(String(id))
    }
  }

  const site = await req.payload.findGlobal({ slug: 'site', depth: 0, overrideAccess: true, req })

  for (const id of teaserImageIds(site)) {
    open.add(String(id))
  }

  const { docs: media } = await req.payload.find({
    collection: 'media',
    where: { id: { in: ids } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })

  const sale = await saleState(req, exhibitions, site)

  for (const medium of media) {
    const locked = !open.has(String(medium.id))
    const forSale = sale.forSale.has(String(medium.id)) && isSellableMedia(medium)
    const watermarkKey = forSale ? sale.keyFor(medium) : ''

    if (
      medium.locked !== locked ||
      Boolean(medium.forSale) !== forSale ||
      (medium.watermarkKey || '') !== watermarkKey
    ) {
      await req.payload.update({
        collection: 'media',
        id: medium.id,
        data: { locked, forSale, watermarkKey },
        depth: 0,
        overrideAccess: true,
        req,
      })
    }
  }
}
