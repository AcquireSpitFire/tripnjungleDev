// The sections with a tile on the start page and their teaser images, loaded as a visitor: only
// public images are found (a teaser image is public while its section is shown).
import type { Payload } from 'payload'

import type { Media } from '../payload-types'
import { visibleSections, type VisibleSection } from '../domain/sections'
import type { SiteSettings } from './site-settings'

export async function findSectionTiles(
  payload: Payload,
  settings: SiteSettings,
): Promise<{ sections: VisibleSection[]; images: Map<string, Media> }> {
  const sections = visibleSections(settings).filter((section) => section.tile !== false)
  const imageIds = sections
    .map((section) => section.teaserImageId)
    .filter((id): id is number | string => id !== null)
  const { docs } = imageIds.length
    ? await payload.find({
        collection: 'media',
        where: { id: { in: imageIds } },
        depth: 0,
        limit: imageIds.length,
        overrideAccess: false,
      })
    : { docs: [] as Media[] }

  return { sections, images: new Map(docs.map((image) => [String(image.id), image])) }
}
