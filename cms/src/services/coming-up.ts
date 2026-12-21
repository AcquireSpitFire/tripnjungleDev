// Everything the start page may announce, loaded the way an anonymous visitor sees it: one source
// per kind, asked in the order of COMING_UP_SOURCES. Which of the candidates are shown, and in
// which order: src/domain/coming-up.ts. A new kind of announcement adds a source here.
import type { Payload } from 'payload'

import {
  comingUp,
  eventAnnouncements,
  exhibitionAnnouncements,
  songAnnouncements,
  type Announcement,
  type ComingUpItem,
} from '../domain/coming-up'
import { isSectionShown, type SectionKey } from '../domain/sections'
import { todayInVienna } from '../shared/dates'
import { findUpcomingEvents } from './events'
import { findPublicExhibitions } from './public-exhibitions'
import { findComingPicks } from './radio'
import type { SiteSettings } from './site-settings'

export type ComingUpSource = {
  name: string
  // Only asked while this section is shown (src/domain/sections.ts)
  section?: SectionKey
  candidates: (payload: Payload, settings: SiteSettings) => Promise<Announcement<ComingUpItem>[]>
}

// The public exhibitions (with an upcoming date or "Coming soon")
const exhibitions: ComingUpSource = {
  name: 'exhibitions',
  candidates: async (payload) => exhibitionAnnouncements(await findPublicExhibitions(payload)),
}

// The published upcoming events
const events: ComingUpSource = {
  name: 'events',
  section: 'events',
  candidates: async (payload) => eventAnnouncements(await findUpcomingEvents(payload)),
}

// The coming songs of the month
const songs: ComingUpSource = {
  name: 'songs of the month',
  section: 'radio',
  candidates: async (payload) => songAnnouncements(await findComingPicks(payload)),
}

export const COMING_UP_SOURCES: readonly ComingUpSource[] = [exhibitions, events, songs]

export async function findComingUp(
  payload: Payload,
  settings: SiteSettings,
): Promise<ComingUpItem[]> {
  const candidates = await Promise.all(
    COMING_UP_SOURCES.filter(
      (source) => !source.section || isSectionShown(settings, source.section),
    ).map((source) => source.candidates(payload, settings)),
  )

  return comingUp(todayInVienna(), candidates.flat())
}
