import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  CollectionConfig,
  Where,
} from 'payload'

import { canManageEvents } from '../access/roles'
import { auditFields, auditHook } from '../audit'
import { requireAcceptedTerms } from '../contributor-terms'
import { eventPosterIds } from '../media-lock/media-ids'
import { syncMediaLocks } from '../media-lock/sync'
import { limitPublicQueries } from '../query-limits'
import { SLUG_RULE, isSlug } from '../../shared/slug'

// An event of the collective that is not an exhibition: party, exhibition opening, video
// premiere, magazine or music release, merch drop … Shown on /events (and later on the start
// page) together with the upcoming exhibitions, sorted by date.
//
//   status   planning  – only visible in the admin; posters stay locked
//            published – visible to everybody, posters become public (src/backend/media-lock/sync.ts)
//
// Only admins and managers with the section "Events" create and change events
// (src/backend/access/roles.ts). Visitors read published events only.

// What anonymous visitors (and accounts without the section) may read
const publishedOnly: Where = { status: { equals: 'published' } }

// Media fields only accept media the account may read: Payload validates every chosen id
// against the read access, so nobody can publish a locked photo they cannot see.
const readableMediaOnly = () => true as const

export const EVENT_KINDS = [
  { label: 'Party', value: 'party' },
  { label: 'Exhibition opening', value: 'opening' },
  { label: 'Video premiere', value: 'premiere' },
  { label: 'Release (magazine, music …)', value: 'release' },
  { label: 'Merch drop', value: 'drop' },
  // Shown on the start page only in its week and only if nothing else happens then (src/web/hub.ts)
  { label: 'Playlist release', value: 'playlist' },
  { label: 'Other', value: 'other' },
] as const

// Internal address ("/magazine") or an https link. No "//host" (would leave the site), no
// javascript: or other schemes.
export function isEventLink(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) {
    return false
  }

  const link = value.trim()

  return /^\/(?!\/)[^\s]*$/.test(link) || /^https:\/\/[^\s/]+\.[^\s]+$/.test(link)
}

// Posters used now and posters removed by this change (or the status changed): both may change
// their lock state
const syncPostersAfterChange: CollectionAfterChangeHook = async ({ doc, previousDoc, req }) => {
  await syncMediaLocks(req, [...eventPosterIds(doc), ...eventPosterIds(previousDoc)])

  return doc
}

// The deleted event no longer counts: its posters are locked unless used elsewhere
const syncPostersAfterDelete: CollectionAfterDeleteHook = async ({ doc, req }) => {
  await syncMediaLocks(req, eventPosterIds(doc))

  return doc
}

export const Events: CollectionConfig = {
  slug: 'events',
  labels: { singular: 'Event', plural: 'Events' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'kind', 'date', 'status', 'updatedAt'],
    description:
      'Parties, openings, premieres, releases, drops … Published events are listed under Events together with the upcoming exhibitions (exhibitions appear there by themselves, no event needed).',
    hidden: ({ user }) => !canManageEvents(user),
  },
  access: {
    read: ({ req }) => (canManageEvents(req.user) ? true : publishedOnly),
    create: ({ req }) => canManageEvents(req.user),
    update: ({ req }) => canManageEvents(req.user),
    delete: ({ req }) => canManageEvents(req.user),
  },
  defaultSort: 'date',
  hooks: {
    // Page size for visitors at most 100 (src/backend/query-limits.ts)
    beforeOperation: [limitPublicQueries],
    beforeChange: [requireAcceptedTerms, auditHook()],
    afterChange: [syncPostersAfterChange],
    afterDelete: [syncPostersAfterDelete],
  },
  fields: [
    {
      name: 'title',
      label: 'Title',
      type: 'text',
      required: true,
    },
    {
      name: 'slug',
      label: 'ID',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      admin: {
        description:
          'Lowercase letters, numbers and hyphens, e.g. summer-party-2027. Used as anchor: /events#summer-party-2027.',
      },
      validate: (value: unknown) => (isSlug(value) ? true : SLUG_RULE),
    },
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          label: 'Kind',
          type: 'select',
          required: true,
          defaultValue: () => 'party',
          options: [...EVENT_KINDS],
          admin: { width: '50%', isClearable: false },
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
          admin: { width: '50%', isClearable: false },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'date',
          label: 'Date',
          type: 'date',
          required: true,
          admin: {
            date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
            width: '25%',
          },
        },
        {
          name: 'time',
          label: 'Time',
          type: 'text',
          admin: { placeholder: '22:00', width: '20%' },
          validate: (value: unknown) =>
            !value || (typeof value === 'string' && /^\d{1,2}:\d{2}$/.test(value))
              ? true
              : 'Format HH:MM, e.g. 22:00.',
        },
        {
          name: 'endDate',
          label: 'Until (optional)',
          type: 'date',
          admin: {
            date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
            width: '25%',
            description: 'For events over several days.',
          },
          validate: (value: unknown, { siblingData }: { siblingData: Record<string, unknown> }) =>
            !value ||
            !siblingData?.date ||
            new Date(String(value)) >= new Date(String(siblingData.date))
              ? true
              : '“Until” cannot be before the date.',
        },
        {
          name: 'location',
          label: 'Location',
          type: 'text',
          admin: { width: '30%' },
        },
      ],
    },
    {
      name: 'posters',
      label: 'Posters',
      type: 'upload',
      relationTo: 'media',
      hasMany: true,
      filterOptions: readableMediaOnly,
      admin: { description: 'Become public as soon as the event is published.' },
    },
    {
      name: 'description',
      label: 'Description',
      type: 'textarea',
    },
    {
      type: 'row',
      fields: [
        {
          name: 'link',
          label: 'Link',
          type: 'text',
          admin: {
            width: '60%',
            placeholder: 'https://… or /exhibition/…',
            description:
              'Tickets, video, release page … An address on this site (“/…”) or an https link.',
          },
          validate: (value: unknown) =>
            !value || isEventLink(value)
              ? true
              : 'An address starting with “/” or an https:// link.',
        },
        {
          name: 'linkLabel',
          label: 'Link text',
          type: 'text',
          maxLength: 40,
          admin: { width: '40%', placeholder: 'More ›' },
        },
      ],
    },
    {
      name: 'exhibition',
      label: 'Belongs to exhibition',
      type: 'relationship',
      relationTo: 'exhibitions',
      admin: {
        position: 'sidebar',
        description: 'Optional, e.g. for the opening of an exhibition.',
      },
    },
    ...auditFields(),
  ],
}
