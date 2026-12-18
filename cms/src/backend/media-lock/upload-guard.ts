import { ValidationError, type PayloadRequest } from 'payload'

import { canManageExhibitions, getUserId } from '../access/roles'
import { toId } from '../../domain/visibility'
import type { Id } from './media-ids'

// Accounts without the right to publish (artists, editors) must not be able to make a
// locked medium public by placing it somewhere public: as a poster, as gallery item
// of an open exhibition, or as an artist portrait. Media they ADD therefore have to be
// public already or their own upload. Media that were in the document before are not
// checked, so saving or reordering an existing exhibition keeps working.
export async function assertMediaMayBeAdded(
  req: PayloadRequest,
  nextIds: Id[],
  previousIds: Id[],
  collection: 'exhibitions' | 'artists',
): Promise<void> {
  if (canManageExhibitions(req.user)) {
    return
  }

  const before = new Set(previousIds.map(String))
  const added = [...new Set(nextIds.map(String))].filter((id) => !before.has(id))

  if (!added.length) {
    return
  }

  const userId = getUserId(req.user)
  const { docs } = await req.payload.find({
    collection: 'media',
    where: { id: { in: added } },
    depth: 0,
    pagination: false,
    overrideAccess: true,
    req,
  })

  const blocked = docs.filter(
    (medium) =>
      medium.locked !== false &&
      (userId === null || String(toId(medium.createdBy)) !== String(userId)),
  )

  if (blocked.length || docs.length < added.length) {
    throw new ValidationError({
      collection,
      errors: [
        {
          path: collection === 'artists' ? 'portrait' : 'gallery',
          message:
            'You can only add photos that are already public or that you uploaded yourself. Ask a manager to add the others.',
        },
      ],
    })
  }
}
