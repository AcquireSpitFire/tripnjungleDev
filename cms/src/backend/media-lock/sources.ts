// What makes a medium public: one source per place a medium can be shown. syncMediaLocks
// (./sync.ts) asks every source of MEDIA_LOCK_SOURCES; a medium is public as soon as one of them
// names it. A new place that shows media (a collection, a field of the Site settings) adds a
// source here – and calls syncMediaLocks from its hooks – instead of changing the sync.
import type { PayloadRequest } from 'payload'

import type { Exhibition, Site } from '../../payload-types'
import { teaserImageIds } from '../../domain/sections'
import { contentIsOpen, getRelease, toId } from '../../domain/visibility'
import { eventPosterIds, songPickImageIds, type Id } from './media-ids'

export type MediaLockContext = {
  req: PayloadRequest
  // The media being synced (as strings)
  ids: string[]
  // The exhibitions that use one of them (loaded once: the sale state needs them as well)
  exhibitions: Exhibition[]
  site: Site
}

export type MediaLockSource = {
  // Where the media are shown, for errors and docs
  name: string
  // The media of context.ids this source makes public (others may be named too, they are ignored)
  publicIds: (context: MediaLockContext) => Id[] | Promise<Id[]>
}

const present = (id: Id | null): id is Id => id !== null

// Posters of an exhibition that is not in "planning"; gallery items (the cover is one of them)
// of an exhibition whose content is open (public or locked with link, not in planning)
const exhibitions: MediaLockSource = {
  name: 'exhibitions',
  publicIds: ({ exhibitions }) =>
    exhibitions
      .flatMap((exhibition) => [
        ...(getRelease(exhibition) !== 'planning' ? exhibition.posters || [] : []).map(toId),
        ...(contentIsOpen(exhibition) ? exhibition.gallery || [] : []).map((row) => toId(row.file)),
      ])
      .filter(present),
}

// Portraits of artist profiles
const artists: MediaLockSource = {
  name: 'artists',
  publicIds: async ({ req, ids }) => {
    const { docs } = await req.payload.find({
      collection: 'artists',
      where: { portrait: { in: ids } },
      depth: 0,
      pagination: false,
      overrideAccess: true,
      req,
    })

    return docs.map((artist) => toId(artist.portrait)).filter(present)
  },
}

// Posters of published events (src/backend/collections/Events.ts)
const events: MediaLockSource = {
  name: 'events',
  publicIds: async ({ req, ids }) => {
    const { docs } = await req.payload.find({
      collection: 'events',
      where: { and: [{ posters: { in: ids } }, { status: { equals: 'published' } }] },
      depth: 0,
      pagination: false,
      overrideAccess: true,
      req,
    })

    return docs.flatMap((event) => eventPosterIds(event))
  },
}

// Images of published songs of the month (src/backend/collections/SongPicks.ts)
const songPicks: MediaLockSource = {
  name: 'song-picks',
  publicIds: async ({ req, ids }) => {
    const { docs } = await req.payload.find({
      collection: 'song-picks',
      where: { and: [{ image: { in: ids } }, { status: { equals: 'published' } }] },
      depth: 0,
      pagination: false,
      overrideAccess: true,
      req,
    })

    return docs.flatMap((pick) => songPickImageIds(pick))
  },
}

// Teaser images of shown sections (Site settings → Sections, src/domain/sections.ts)
const sectionTeasers: MediaLockSource = {
  name: 'section teasers',
  publicIds: ({ site }) => teaserImageIds(site),
}

export const MEDIA_LOCK_SOURCES: readonly MediaLockSource[] = [
  exhibitions,
  artists,
  events,
  songPicks,
  sectionTeasers,
]
