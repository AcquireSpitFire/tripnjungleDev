import type { PayloadRequest } from 'payload'

import type { Exhibition, Media, Site } from '../../payload-types'
import { isOffered } from '../../domain/shop/offers'
import { toId } from '../../domain/visibility'
import { watermarkSettings, watermarkSourceId } from '../../domain/watermark'
import { watermarkKey } from '../../services/watermark'

// Which media are for sale (some exhibition offers a print of them, src/services/shop/catalog.ts) and
// the watermark key of each one (the watermark image follows watermarkSourceId in src/domain/watermark.ts)
export async function saleState(
  req: PayloadRequest,
  exhibitions: Pick<Exhibition, 'id' | 'gallery' | 'watermark'>[],
  site: Site,
): Promise<{ forSale: Set<string>; keyFor: (medium: Media) => string }> {
  const forSale = new Set<string>()

  for (const exhibition of exhibitions) {
    for (const row of exhibition.gallery || []) {
      const id = toId(row.file)

      if (id !== null && (row.prints || []).some(isOffered)) {
        forSale.add(String(id))
      }
    }
  }

  if (!forSale.size) {
    return { forSale, keyFor: () => '' }
  }

  const settings = watermarkSettings(site)
  const sourceOf = new Map(
    [...forSale].map((id) => [id, watermarkSourceId(id, exhibitions, site.watermarkImage)]),
  )
  const sourceIds = [...new Set([...sourceOf.values()].filter((id) => id !== null).map(String))]
  const { docs: sources } = sourceIds.length
    ? await req.payload.find({
        collection: 'media',
        where: { id: { in: sourceIds } },
        depth: 0,
        pagination: false,
        overrideAccess: true,
        req,
      })
    : { docs: [] as Media[] }
  const sourceById = new Map(sources.map((source) => [String(source.id), source]))

  return {
    forSale,
    keyFor: (medium) => {
      const sourceId = sourceOf.get(String(medium.id))
      const source =
        sourceId === null || sourceId === undefined
          ? null
          : sourceById.get(String(sourceId)) || null

      return watermarkKey(medium, source, settings)
    },
  }
}
