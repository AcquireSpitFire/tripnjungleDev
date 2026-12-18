import type { GlobalAfterChangeHook, GlobalConfig } from 'payload'

import { isAdmin } from '../access/roles'
import type { Site as SiteDoc } from '../../payload-types'
import { shopStatusEndpoint } from '../endpoints/shop-status'
import { syncMediaLocks } from '../media-lock/sync'
import { toId } from '../../domain/visibility'
import { aboutTab } from './site/about'
import { contributorTermsTab } from './site/contributor-terms'
import { legalNoticeTab } from './site/legal-notice'
import { privacyTab } from './site/privacy'
import { qrTab } from './site/qr'
import { sectionsTab } from './site/sections'
import { shopTab } from './site/shop'

// Site-wide settings: About text, contact, legal notice, privacy policy, sections, shop,
// contributor terms, QR labels – one tab each in src/backend/globals/site/. Read by the route handlers (/about, /imprint,
// /privacy, …) and inserted into the templates. Only admins may read and change them via the API
// and the admin panel; the pages themselves load them on the server.

// A new watermark (image, opacity, size, position): every photo for sale gets a new key and so
// new watermarked files (src/services/watermark.ts)
const resyncWatermarkedMedia: GlobalAfterChangeHook = async ({ doc, previousDoc, req }) => {
  const watermarkOf = (site: typeof doc) =>
    JSON.stringify([
      toId(site?.watermarkImage),
      site?.watermarkOpacity,
      site?.watermarkSize,
      site?.watermarkPosition,
    ])

  if (watermarkOf(doc) !== watermarkOf(previousDoc)) {
    const { docs } = await req.payload.find({
      collection: 'media',
      where: { forSale: { equals: true } },
      depth: 0,
      pagination: false,
      overrideAccess: true,
      select: {},
      req,
    })

    await syncMediaLocks(
      req,
      docs.map((medium) => medium.id),
    )
  }

  return doc
}

// Teaser images of the sections are public while their section is shown: every image that was
// or is a teaser gets its lock recomputed (src/backend/media-lock/sync.ts)
const resyncTeaserImages: GlobalAfterChangeHook = async ({ doc, previousDoc, req }) => {
  const rowsOf = (site: Pick<SiteDoc, 'sections'> | null | undefined) =>
    (site?.sections || []).map((row) => ({
      section: row.section,
      shown: row.shown,
      image: toId(row.teaserImage),
    }))
  const before = rowsOf(previousDoc)
  const after = rowsOf(doc)

  if (JSON.stringify(before) !== JSON.stringify(after)) {
    await syncMediaLocks(
      req,
      [...before, ...after].map((row) => row.image).filter((id) => id !== null),
    )
  }

  return doc
}

export const Site: GlobalConfig = {
  slug: 'site',
  label: 'Site settings',
  access: {
    read: ({ req }) => isAdmin(req.user),
    update: ({ req }) => isAdmin(req.user),
  },
  endpoints: [shopStatusEndpoint],
  hooks: {
    afterChange: [resyncWatermarkedMedia, resyncTeaserImages],
  },
  admin: {
    hidden: ({ user }) => !isAdmin(user),
    description:
      'Texts for About, the legal notice (Impressum), the privacy policy, the shop and the QR labels. Fill in everything before going live.',
  },
  fields: [
    {
      type: 'tabs',
      tabs: [
        aboutTab,
        sectionsTab,
        legalNoticeTab,
        privacyTab,
        shopTab,
        contributorTermsTab,
        qrTab,
      ],
    },
  ],
}
