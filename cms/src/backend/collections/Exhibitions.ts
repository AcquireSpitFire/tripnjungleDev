import type { CollectionConfig, FieldAccess, Where } from 'payload'

import {
  canManageExhibitions,
  exhibitionManagersOnlyField,
  getAccessibleExhibitionIds,
  getArtistProfileId,
  idIn,
  isArtist,
  loggedInField,
} from '../access/roles'
import { exhibitionQrEndpoint } from '../endpoints/exhibition-qr'
import { auditFields, auditHook } from '../audit'
import { requireAcceptedTerms } from '../contributor-terms'
import { limitPublicQueries } from '../query-limits'
import { SLUG_RULE, isSlug } from '../../shared/slug'
import { contentIsOpen, getVisibility, requestedSlug } from '../../domain/visibility'
import { getYouTubeId } from '../../domain/youtube'
import {
  appendBulkUploads,
  artistCreatesPlanned,
  checkAddedMedia,
  deriveVisibility,
  keepPrintsWithTheirPhoto,
  syncMediaAfterChange,
  syncMediaAfterDelete,
  withDerivedValues,
} from './exhibitions/hooks'
import { printsField } from './exhibitions/prints-field'

// An exhibition.
//
// Two settings control what visitors see:
//
//   release     scheduled   – with a date (Events until the date, Archive afterwards)
//               comingSoon  – without a date, listed at the end of the upcoming events
//               planning    – only visible in the admin; for visitors the
//                             exhibition does not exist (posters locked too)
//
//   visibility  locked      – poster and details visible, content not
//               link        – like locked, but /exhibition/<id> shows the content
//                             (missing from slideshow, exhibitions list, sitemap)
//               public      – unlocked
//
// "locked" (true/false) stays as a derived field for API and frontend:
// locked = visibility !== 'public'. Old entries without visibility/release
// are read from "locked" or as "scheduled".
//
// Access without login:
//   - The API does not return exhibitions in "planning".
//   - The gallery (and with it the cover) is missing from the response, except for public and link.
//   - The media files themselves are protected by the media collection
//     (field "locked", kept in sync by src/backend/media-lock/sync.ts).
//
// Accounts (see src/backend/access/roles.ts): admins and exhibition managers may do
// everything; ID, release, visibility and the credited artists can only be
// changed by them. Artist accounts create exhibitions (always Planning + Locked,
// credited to their own profile) and edit the ones that credit them. Editor
// accounts edit the content of the exhibitions listed in "editors".

// What anonymous visitors may read: everything except "planning"
// (old entries without the field count as scheduled)
const publicWhere: Where = {
  or: [{ release: { not_equals: 'planning' } }, { release: { exists: false } }],
}

// Gallery (with the cover): visible when logged in (the collection read access already
// limits artists/editors to their own exhibitions), public, or "with link" – the latter
// only when the request asks for exactly this exhibition (not in lists, see requestedSlug)
const onlyWhenUnlocked: FieldAccess = ({ req, doc }) => {
  if (req.user) {
    return true
  }

  if (!contentIsOpen(doc)) {
    return false
  }

  return getVisibility(doc) !== 'link' || requestedSlug(req) === doc?.slug
}

// Media fields only accept media the account may read. "true" adds no filter of its own,
// but makes Payload validate every chosen id against the read access of the account
// (otherwise an editor could enter the id of a locked image of another exhibition and
// make it public through their own exhibition).
const readableMediaOnly = () => true as const

export const Exhibitions: CollectionConfig = {
  slug: 'exhibitions',
  labels: {
    singular: 'Exhibition',
    plural: 'Exhibitions',
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'release', 'date', 'visibility', 'updatedAt'],
  },
  access: {
    // Managers see everything, artists/editors only their own exhibitions (also in the
    // admin list), visitors everything except "planning". The public pages call the API
    // without cookies (public/js/data.js), so a login never changes what the site shows.
    read: async ({ req }) => {
      if (canManageExhibitions(req.user)) {
        return true
      }

      if (req.user) {
        return idIn(await getAccessibleExhibitionIds(req))
      }

      return publicWhere
    },
    create: ({ req }) =>
      canManageExhibitions(req.user) ||
      (isArtist(req.user) && getArtistProfileId(req.user) !== null),
    update: async ({ req }) => {
      if (canManageExhibitions(req.user)) {
        return true
      }

      return req.user ? idIn(await getAccessibleExhibitionIds(req)) : false
    },
    delete: ({ req }) => canManageExhibitions(req.user),
  },
  defaultSort: 'date',
  // GET /api/exhibitions/:id/qr – QR codes of the photos (PNG / printable PDF)
  endpoints: [exhibitionQrEndpoint],
  hooks: {
    // Page size for visitors/artists/editors at most 100 (src/backend/query-limits.ts)
    beforeOperation: [limitPublicQueries],
    // In this order; what each one does: src/backend/collections/exhibitions/hooks.ts
    beforeChange: [
      // Artists, editors and managers only after accepting the contributor terms
      requireAcceptedTerms,
      keepPrintsWithTheirPhoto,
      auditHook(),
      artistCreatesPlanned,
      deriveVisibility,
      appendBulkUploads,
      checkAddedMedia,
    ],
    afterRead: [withDerivedValues],
    afterChange: [syncMediaAfterChange],
    afterDelete: [syncMediaAfterDelete],
  },
  fields: [
    {
      name: 'slug',
      label: 'ID (URL)',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      // Set when creating; changing it later breaks links and printed QR codes
      access: { update: exhibitionManagersOnlyField },
      admin: {
        description:
          'Lowercase letters, numbers and hyphens only, e.g. exhibition-3. Used in the URL.',
      },
      validate: (value: unknown) => (isSlug(value) ? true : SLUG_RULE),
    },
    {
      // Accounts that may change the content of this exhibition (not publish it)
      name: 'editors',
      label: 'Editors',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      filterOptions: { role: { in: ['editor', 'artist'] } },
      access: {
        read: loggedInField,
        create: exhibitionManagersOnlyField,
        update: exhibitionManagersOnlyField,
      },
      admin: {
        position: 'sidebar',
        description:
          'Editor or artist accounts that may change texts, captions, alt texts, photos and their order. They cannot change ID, release, visibility or these assignments, and cannot delete the exhibition.',
      },
    },
    {
      // Public link with a copy button (sidebar, only after the first save)
      name: 'publicLink',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '/admin/ExhibitionLink#ExhibitionLink' },
      },
    },
    {
      // "QR codes for all photos (PDF)" (sidebar, only after the first save)
      name: 'qrCodes',
      type: 'ui',
      admin: {
        position: 'sidebar',
        components: { Field: '/admin/ExhibitionQrCodes#ExhibitionQrCodes' },
      },
    },
    {
      // Overrides the watermark of Site settings → Shop for the photos for sale in this
      // exhibition. The image itself stays locked: the server reads it from disk.
      name: 'watermark',
      label: 'Watermark (optional)',
      type: 'upload',
      relationTo: 'media',
      filterOptions: readableMediaOnly,
      access: {
        read: loggedInField,
        create: exhibitionManagersOnlyField,
        update: exhibitionManagersOnlyField,
      },
      admin: {
        position: 'sidebar',
        description:
          'PNG with transparency, laid lightly over the photos for sale in this exhibition. Empty = the watermark of Site settings → Shop.',
      },
    },
    {
      name: 'title',
      label: 'Title',
      type: 'text',
      required: true,
    },
    {
      name: 'theme',
      label: 'Theme',
      type: 'text',
    },
    {
      name: 'artists',
      label: 'Artists',
      type: 'relationship',
      relationTo: 'artists',
      hasMany: true,
      access: { create: exhibitionManagersOnlyField, update: exhibitionManagersOnlyField },
      admin: {
        description:
          'Who made the exhibition. Shown as “by …” with a link to the artist page. Artist accounts of these profiles may edit the exhibition.',
      },
    },
    {
      name: 'description',
      label: 'Description',
      type: 'textarea',
      maxLength: 20000,
    },
    {
      name: 'release',
      label: 'Release',
      type: 'select',
      access: { create: exhibitionManagersOnlyField, update: exhibitionManagersOnlyField },
      // Default as a function: applies in the form, but not as a column default in the database
      defaultValue: () => 'scheduled',
      options: [
        { label: 'Date', value: 'scheduled' },
        { label: 'Coming soon (no date, at the end of the events)', value: 'comingSoon' },
        { label: 'Planning (only visible in the admin)', value: 'planning' },
      ],
      admin: {
        isClearable: false,
        description:
          'Date: listed under Events, in the Archive after the date. Coming soon: listed without a date at the end of the events. Planning: already created, but not visible to visitors anywhere.',
      },
    },
    {
      type: 'row',
      fields: [
        {
          name: 'date',
          label: 'Date',
          type: 'date',
          admin: {
            date: { pickerAppearance: 'dayOnly', displayFormat: 'dd.MM.yyyy' },
            width: '34%',
            condition: (data) => (data?.release || 'scheduled') === 'scheduled',
          },
        },
        {
          name: 'time',
          label: 'Time',
          type: 'text',
          admin: {
            placeholder: '19:00',
            width: '33%',
            condition: (data) => (data?.release || 'scheduled') === 'scheduled',
          },
          validate: (value: unknown) =>
            !value || (typeof value === 'string' && /^\d{1,2}:\d{2}$/.test(value))
              ? true
              : 'Format HH:MM, e.g. 19:00.',
        },
        {
          name: 'location',
          label: 'Location',
          type: 'text',
          admin: { width: '33%' },
        },
      ],
    },
    {
      name: 'visibility',
      label: 'Visibility',
      type: 'select',
      access: { create: exhibitionManagersOnlyField, update: exhibitionManagersOnlyField },
      defaultValue: () => 'locked',
      options: [
        { label: 'Locked', value: 'locked' },
        { label: 'Locked with link', value: 'link' },
        { label: 'Public', value: 'public' },
      ],
      admin: {
        isClearable: false,
        description:
          'Locked: poster and details are visible, the exhibition itself (cover, images, videos) is not. Locked with link: like locked, but whoever opens the address /exhibition/<ID> sees the exhibition. The address is not secret (the ID appears in the public lists): only for previews that anybody may see. Public: visible to everyone, also in the slideshow and Exhibitions.',
      },
    },
    {
      // Derived from "visibility" (see beforeChange); kept for API and frontend
      name: 'locked',
      type: 'checkbox',
      defaultValue: true,
      access: { create: exhibitionManagersOnlyField, update: exhibitionManagersOnlyField },
      admin: { hidden: true },
    },
    {
      name: 'video',
      label: 'Intro video (YouTube)',
      type: 'text',
      admin: {
        placeholder: 'https://www.youtube.com/watch?v=…',
        description: 'Played before the exhibition and embedded on the exhibition page.',
      },
      validate: (value: unknown) =>
        !value || getYouTubeId(value) ? true : 'Not a valid YouTube URL or ID.',
    },
    {
      name: 'posters',
      label: 'Posters',
      type: 'upload',
      relationTo: 'media',
      filterOptions: readableMediaOnly,
      hasMany: true,
      maxRows: 10,
      admin: {
        description:
          'Posters for the home page, Events and Archive. Public, except in the release “Planning”.',
      },
    },
    {
      // Legacy (up to release 4.1 the cover was a separate upload). The migration
      // 20261205_cover_from_gallery moved every cover into the gallery (ticked "Cover") and emptied
      // this field. It stays hidden only so the database table is not rebuilt; remove in release 5.
      name: 'frontPage',
      label: 'Cover (old)',
      type: 'upload',
      relationTo: 'media',
      access: { read: () => false, create: () => false, update: () => false },
      admin: { hidden: true },
    },
    {
      // Bulk upload: "Create New" opens Payload's dialog for multiple files.
      // On save the files move as new rows to the end of "gallery"
      // (beforeChange); this field is empty again afterwards.
      name: 'bulkMedia',
      label: 'Add several photos at once',
      type: 'upload',
      relationTo: 'media',
      filterOptions: readableMediaOnly,
      hasMany: true,
      access: { read: ({ req }) => Boolean(req.user) },
      admin: {
        description:
          'Choose “Create New”, drop all files at once (10, 20 or more) and save; the alt text can already be entered per file. After saving the exhibition they appear below under “Images and videos”, where name and alt text can be changed at any time.',
      },
    },
    {
      name: 'gallery',
      label: 'Images and videos',
      type: 'array',
      labels: { singular: 'Item', plural: 'Items' },
      maxRows: 300,
      access: { read: onlyWhenUnlocked },
      admin: {
        description:
          'Reorder by drag & drop. Shown in the slideshow and the gallery in this order. Tick “Cover” at the item that stands for the exhibition on the other pages (Exhibitions list, preview when shared); none ticked = the first item. In the exhibition itself the cover is a normal item at its place.',
      },
      // A custom validate replaces Payload's own maxRows check, so it is repeated here
      validate: (rows: unknown) => {
        const list = Array.isArray(rows) ? rows : []

        if (list.length > 300) {
          return 'At most 300 items.'
        }

        return (
          list.filter((row) => (row as { cover?: unknown })?.cover === true).length <= 1 ||
          'Only one item can be the cover – untick the others.'
        )
      },
      fields: [
        {
          // The cover of the exhibition (src/domain/cover.ts): the image of the Exhibitions list and
          // of link previews. In the exhibition it is a normal item at its place. No default
          // value on purpose: empty = not the cover, no column default.
          name: 'cover',
          label: 'Cover',
          type: 'checkbox',
        },
        {
          name: 'file',
          label: 'File',
          type: 'upload',
          relationTo: 'media',
          filterOptions: readableMediaOnly,
          required: true,
        },
        {
          name: 'name',
          label: 'Name / caption',
          type: 'text',
        },
        {
          // Taken from the file's alt text on bulk upload, editable here afterwards.
          // Empty = alt text of the file (media collection).
          name: 'alt',
          label: 'Alt text',
          type: 'text',
          admin: { description: 'Short image description (accessibility, SEO).' },
        },
        {
          // QR code of this photo: preview, copy image/link, printable PDF
          name: 'qrCode',
          type: 'ui',
          admin: { components: { Field: '/admin/QrCodeField#QrCodeField' } },
        },
        {
          // Only needed when this photo is by someone else than the exhibition's artists
          name: 'artist',
          label: 'Artist of this photo',
          type: 'relationship',
          relationTo: 'artists',
          admin: { description: 'Leave empty if it is by the artists of the exhibition.' },
        },
        printsField,
      ],
    },
    ...auditFields(),
  ],
}
