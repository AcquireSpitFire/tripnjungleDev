// The songs of the month (src/backend/collections/SongPicks.ts) and the radio settings for the pages.
// Picks are loaded the way an anonymous visitor sees them: only published ones.
import type { Payload } from 'payload'

import type { RadioSetting, SongPick } from '../payload-types'
import { currentMonth } from '../domain/song-months'

// Published picks that are out already (month up to the current one), newest month first.
// A pick published ahead of its month is only announced on the start page (src/web/hub.ts).
// 100 months are more than eight years of songs.
export async function findPublishedPicks(payload: Payload): Promise<SongPick[]> {
  const result = await payload.find({
    collection: 'song-picks',
    where: { month: { less_than_equal: currentMonth() } },
    depth: 1,
    limit: 100,
    sort: '-month',
    overrideAccess: false,
  })

  return result.docs
}

// Published picks of this and the coming months (to announce them on the start page around the
// 1st of their month), earliest first
export async function findComingPicks(payload: Payload): Promise<SongPick[]> {
  const result = await payload.find({
    collection: 'song-picks',
    where: { month: { greater_than_equal: currentMonth() } },
    depth: 1,
    limit: 3,
    sort: 'month',
    overrideAccess: false,
  })

  return result.docs
}

// The song of the month that is out now (the newest published one up to this month), or null
export async function findCurrentPick(payload: Payload): Promise<SongPick | null> {
  const result = await payload.find({
    collection: 'song-picks',
    where: { month: { less_than_equal: currentMonth() } },
    depth: 1,
    limit: 1,
    sort: '-month',
    overrideAccess: false,
  })

  return result.docs[0] || null
}

export async function getRadioSettings(payload: Payload): Promise<RadioSetting> {
  return payload.findGlobal({ slug: 'radio-settings', depth: 0, overrideAccess: true })
}
