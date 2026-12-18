// The site-wide settings (global "site", src/backend/globals/Site.ts). Loaded with access override:
// they hold internal fields too (shop, legal), so the pages only ever show the fields they need.
import type { Payload } from 'payload'

import type { Site } from '../payload-types'

export type SiteSettings = Site

export async function getSiteSettings(payload: Payload): Promise<SiteSettings> {
  return payload.findGlobal({ slug: 'site', depth: 0, overrideAccess: true })
}
