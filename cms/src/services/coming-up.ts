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
import { isSectionShown } from '../domain/sections'
import { todayInVienna } from '../shared/dates'
import { findUpcomingEvents } from './events'
import { findPublicExhibitions } from './public-exhibitions'
import { findComingPicks } from './radio'
import type { SiteSettings } from './site-settings'

export type ComingUpSource = {
  name: string
  candidates: (payload: Payload, settings: SiteSettings) => Promise<Announcement<ComingUpItem>[]>
}

// The public exhibitions (with an upcoming date or "Coming soon")
const exhibitions: ComingUpSource = {
  name: 'exhibitions',
  candidates: async (payload) => exhibitionAnnouncements(await findPublicExhibitions(payload)),
}

// The published upcoming events, while the section Events is shown
const events: ComingUpSource = {
  name: 'events',
  candidates: async (payload, settings) =>
    isSectionShown(settings, 'events') ? eventAnnouncements(await findUpcomingEvents(payload)) : [],
}

// The coming songs of the month, while the radio is shown
const songs: ComingUpSource = {
  name: 'songs of the month',
  candidates: async (payload, settings) =>
    isSectionShown(settings, 'radio') ? songAnnouncements(await findComingPicks(payload)) : [],
}

export const COMING_UP_SOURCES: readonly ComingUpSource[] = [exhibitions, events, songs]

export async function findComingUp(
  payload: Payload,
  settings: SiteSettings,
): Promise<ComingUpItem[]> {
  const candidates = await Promise.all(
    COMING_UP_SOURCES.map((source) => source.candidates(payload, settings)),
  )

  return comingUp(todayInVienna(), candidates.flat())
}
