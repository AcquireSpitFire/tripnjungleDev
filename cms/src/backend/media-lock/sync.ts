// Keeps the "locked" flag of media in sync with the exhibitions that use them – and "forSale"
// and "watermarkKey" (saleState in ./sale.ts, src/services/watermark.ts).
//
// A medium is public (locked: false) as soon as ANY source of ./sources.ts makes it public:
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

import { isSellableMedia } from '../../domain/shop/offers'
import type { Id } from './media-ids'
import { saleState } from './sale'
import { MEDIA_LOCK_SOURCES } from './sources'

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
  const site = await req.payload.findGlobal({ slug: 'site', depth: 0, overrideAccess: true, req })
  const open = new Set<string>()

  // One after the other: they share the transaction of req
  for (const source of MEDIA_LOCK_SOURCES) {
    for (const id of await source.publicIds({ req, ids, exhibitions, site })) {
      open.add(String(id))
    }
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
