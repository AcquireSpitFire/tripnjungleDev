import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionConfig,
  Where,
} from 'payload'

import { canManageRadio } from '../access/roles'
import { auditFields, auditHook } from '../lib/audit'
import { requireAcceptedTerms } from '../lib/contributor-terms'
import { songPickImageIds, syncMediaLocks } from '../lib/media-lock'
import { parseMusicLink, validateMusicLink } from '../lib/music-links'
import { limitPublicQueries } from '../lib/query-limits'

// Song of the month (radio, /radio and /radio/<month>): one song a month with links to listen to
// it on Spotify, SoundCloud or YouTube, a text that takes the song apart and the reference songs
// it is made of or relates to (original, samples, other versions …).
//
//   status   planning  – only visible in the admin; the image stays locked
//            published – on the radio pages; the image becomes public (src/lib/media-lock.ts)
//
// Only admins and managers with the section "Radio" create and change picks
// (src/access/roles.ts). Visitors read published picks only.

const publishedOnly: Where = { status: { equals: 'published' } }

// Media fields only accept media the account may read (see src/collections/Events.ts)
const readableMediaOnly = () => true as const

export const MONTH_RULE = 'Year and month, e.g. 2026-12.'

export function isMonth(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
}

export const REFERENCE_ROLES = [
  { label: 'Original', value: 'original' },
  { label: 'Sample', value: 'sample' },
  { label: 'Remix', value: 'remix' },
  { label: 'Other version', value: 'version' },
  { label: 'Influence', value: 'influence' },
  { label: 'Other', value: 'other' },
] as const

// At least one listen link and at most one per service: the first one is the player, the others
// "Also on …". (A custom validate replaces Payload's own minRows check, so it is repeated here.)
function listenLinksRule(rows: unknown): true | string {
  const list = Array.isArray(rows) ? rows : []

  if (!list.length) {
    return 'Add at least one link to listen to the song.'
  }

  const providers = list
    .map((row) => parseMusicLink((row as { url?: unknown })?.url)?.provider)
    .filter(Boolean)

  return new Set(providers).size === providers.length || 'One link per service is enough.'
}

// The image used now and the one removed by this change (or the status changed): both may change
// their lock state
const syncImageAfterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
  await syncMediaLocks(req, [...songPickImageIds(doc), ...songPickImageIds(previousDoc)])

  return doc
}

// The deleted pick no longer counts: its image is locked unless used elsewhere
const syncImageAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  await syncMediaLocks(req, songPickImageIds(doc))

  return doc
}

export const SongPicks: CollectionConfig = {
  slug: 'song-picks',
  labels: { singular: 'Song of the month', plural: 'Songs of the month' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['month', 'title', 'artist', 'status', 'updatedAt'],
    description:
      'Radio: one song a month. The newest published one is the song of the month on /radio, all earlier ones are listed below it.',
    hidden: ({ user }) => !canManageRadio(user),
  },
  access: {
    read: ({ req }) => (canManageRadio(req.user) ? true : publishedOnly),
    create: ({ req }) => canManageRadio(req.user),
    update: ({ req }) => canManageRadio(req.user),
    delete: ({ req }) => canManageRadio(req.user),
  },
  defaultSort: '-month',
  hooks: {
    // Page size for visitors at most 100 (src/lib/query-limits.ts)
    beforeOperation: [limitPublicQueries],
    beforeChange: [requireAcceptedTerms, auditHook()],
    afterChange: [syncImageAfterChange],
    afterDelete: [syncImageAfterDelete],
  },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'month',
          label: 'Month',
          type: 'text',
          required: true,
          unique: true,
          index: true,
          admin: {
            width: '25%',
            placeholder: '2026-12',
            description: 'Also the address: /radio/2026-12.',
          },
          validate: (value: unknown) => (isMonth(value) ? true : MONTH_RULE),
        },
        {
          name: 'status',
          label: 'Status',
          type: 'select',
          required: true,
          // As a function: applies in the form, but is no column default in the database
          defaultValue: () => 'planning',
          options: [
            { label: 'Planning (only visible in the admin)', value: 'planning' },
            { label: 'Published', value: 'published' },
          ],
          admin: { width: '35%', isClearable: false },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'title',
          label: 'Song',
          type: 'text',
          required: true,
          admin: { width: '50%' },
        },
        {
          name: 'artist',
          label: 'Artist',
          type: 'text',
          required: true,
          admin: { width: '50%' },
        },
      ],
    },
    {
      name: 'listenLinks',
      label: 'Listen on',
      labels: { singular: 'Link', plural: 'Links' },
      type: 'array',
      minRows: 1,
      maxRows: 3,
      validate: listenLinksRule,
      admin: {
        description:
          'The song on Spotify, SoundCloud and/or YouTube. The first link is the player on the page, the others appear as “Also on …”.',
      },
      fields: [
        {
          name: 'url',
          label: 'Link',
          type: 'text',
          required: true,
          validate: validateMusicLink,
        },
      ],
    },
    {
      name: 'image',
      label: 'Image (optional)',
      type: 'upload',
      relationTo: 'media',
      filterOptions: readableMediaOnly,
      admin: {
        description:
          'Cover or photo for the page and for sharing. Becomes public when the pick is published.',
      },
    },
    {
      name: 'text',
      label: 'Text',
      type: 'textarea',
      admin: {
        rows: 14,
        description:
          'The song taken apart. Blank line = new paragraph, “## ” at the start = heading, lines starting with “- ” = list. [1], [2] … point to the reference songs below (1 = the first one).',
      },
    },
    {
      name: 'references',
      label: 'Reference songs',
      labels: { singular: 'Reference song', plural: 'Reference songs' },
      type: 'array',
      admin: {
        description:
          'The songs this one is made of or relates to: the original of a remix, samples, other versions, influences.',
      },
      fields: [
        {
          type: 'row',
          fields: [
            {
              name: 'title',
              label: 'Song',
              type: 'text',
              required: true,
              admin: { width: '35%' },
            },
            {
              name: 'artist',
              label: 'Artist',
              type: 'text',
              admin: { width: '35%' },
            },
            {
              name: 'role',
              label: 'Role',
              type: 'select',
              required: true,
              defaultValue: () => 'original',
              options: [...REFERENCE_ROLES],
              admin: { width: '30%', isClearable: false },
            },
          ],
        },
        {
          name: 'url',
          label: 'Link (Spotify, SoundCloud or YouTube)',
          type: 'text',
          validate: validateMusicLink,
        },
        {
          name: 'note',
          label: 'Note',
          type: 'textarea',
          maxLength: 400,
          admin: { rows: 2 },
        },
      ],
    },
    ...auditFields(),
  ],
}
