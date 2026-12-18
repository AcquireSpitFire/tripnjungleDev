// The media ids a document refers to, for the lock sync (./sync.ts), the upload guard and the
// read access of media (src/backend/collections/media/access.ts)
import { toId, type Ref } from '../../domain/visibility'

export type Id = number | string

type ExhibitionMedia = {
  posters?: Ref[] | null
  gallery?: { file?: Ref }[] | null
}

// The posters of an event
export function eventPosterIds(doc: { posters?: Ref[] | null } | null | undefined): Id[] {
  return (doc?.posters || []).map(toId).filter((id): id is Id => id !== null)
}

// The image of a song of the month (as a list, like the posters)
export function songPickImageIds(doc: { image?: Ref } | null | undefined): Id[] {
  const id = toId(doc?.image)

  return id === null ? [] : [id]
}

// All media ids an exhibition refers to
export function mediaIdsOf(doc: ExhibitionMedia | null | undefined): Id[] {
  if (!doc) {
    return []
  }

  return [...(doc.posters || []), ...(doc.gallery || []).map((row) => row.file)]
    .map(toId)
    .filter((id): id is Id => id !== null)
}
