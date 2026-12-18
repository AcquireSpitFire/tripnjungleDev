// Everything the start page announces, loaded the way an anonymous visitor sees it: the public
// exhibitions, and – while their section is shown – the upcoming events and songs of the month.
// Which of them are announced, and in which order: src/domain/coming-up.ts.
import type { Payload } from 'payload'

import { comingUpItems, type ComingUpItem } from '../domain/coming-up'
import { isSectionShown } from '../domain/sections'
import { todayInVienna } from '../shared/dates'
import { findUpcomingEvents } from './events'
import { findPublicExhibitions } from './public-exhibitions'
import { findComingPicks } from './radio'
import type { SiteSettings } from './site-settings'

export async function findComingUp(
  payload: Payload,
  settings: SiteSettings,
): Promise<ComingUpItem[]> {
  const [exhibitions, events, picks] = await Promise.all([
    findPublicExhibitions(payload),
    isSectionShown(settings, 'events') ? findUpcomingEvents(payload) : Promise.resolve([]),
    isSectionShown(settings, 'radio') ? findComingPicks(payload) : Promise.resolve([]),
  ])

  return comingUpItems({ today: todayInVienna(), exhibitions, events, picks })
}
