// Fixed test data for the page snapshots (scripts/check-pages.ts): one of each kind of content a
// visitor can meet – public, locked, "link only" and planned exhibitions, events, songs of the
// month, artists, prints – so every page and every branch of its rendering has something to show.
//
// Dates are far in the past (archive) or far in the future (upcoming) and the songs of the month
// are in old months, so the pages do not change with today's date.
import type { AnyDoc, Context } from '../access/context'

export type Fixture = {
  photoId: string
  lockedPhotoId: string
  printId: string
}

export async function seedFixture(t: Context): Promise<Fixture> {
  const { payload, file } = t
  const admin: AnyDoc = await payload.create({
    collection: 'users',
    data: { email: 'admin@pages.local', password: 'admin-password-123', role: 'admin' },
  })
  const asAdmin = { user: admin, overrideAccess: false as const }
  const upload = (alt: string): Promise<AnyDoc> =>
    payload.create({
      collection: 'media',
      data: { alt, rightsConfirmed: true },
      file: file(),
      ...asAdmin,
    })

  const portrait = await upload('Portrait of Ana')
  const openPoster = await upload('Poster: Open show')
  const futurePoster = await upload('Poster: Future show')
  const lockedPoster = await upload('Poster: Locked show')
  const photoA = await upload('A red wall')
  const photoB = await upload('A red sky')
  const photoC = await upload('A red door')
  const lockedPhoto = await upload('Locked photo')
  const linkPhoto = await upload('Link photo')
  const partyPoster = await upload('Poster: Party')
  const songImage = await upload('Cover of the song')
  const teaser = await upload('Teaser of the events')

  const ana: AnyDoc = await payload.create({
    collection: 'artists',
    data: {
      name: 'Ana',
      slug: 'ana',
      pageType: 'profile',
      portrait: portrait.id,
      shortText: 'Ana takes photos at night.',
      contactVia: 'tripnjungle',
    },
    ...asAdmin,
  })
  const ben: AnyDoc = await payload.create({
    collection: 'artists',
    data: { name: 'Ben', slug: 'ben', pageType: 'external', externalUrl: 'https://example.com' },
    ...asAdmin,
  })

  await payload.updateGlobal({
    slug: 'site',
    data: {
      siteDescription: 'Photos from trips & nights out.',
      aboutText: 'We show photos.\n\nAnd <videos>.',
      contactEmail: 'hello@pages.local',
      operatorName: 'Pages Operator',
      operatorStreet: 'Street 1',
      operatorCity: '1010 Vienna',
      operatorCountry: 'Austria',
      operatorEmail: 'operator@pages.local',
      hostName: 'Host Inc.',
      hostAddress: 'Host Street 2',
      sections: [
        { section: 'exhibitions', shown: true },
        { section: 'events', shown: true, teaserText: 'Parties and more', teaserImage: teaser.id },
        { section: 'radio', shown: true, teaserText: 'Songs of the month' },
        { section: 'about', shown: true },
      ],
      shopEnabled: true,
      shippingZones: [
        { name: 'Austria', price: 5, countries: ['AT'], deliveryTime: '2–4 days' },
        {
          name: 'World',
          price: 20,
          freeFrom: 500,
          countries: ['DE', 'US'],
          deliveryTime: '1–3 weeks',
        },
      ],
    },
    ...asAdmin,
  })

  await payload.updateGlobal({
    slug: 'radio-settings',
    data: {
      intro: 'Our favourite songs.\n\nOne a month.',
      playlistSpotify: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
    },
    ...asAdmin,
  })

  const openShow: AnyDoc = await payload.create({
    collection: 'exhibitions',
    data: {
      slug: 'open-show',
      title: 'Open show',
      theme: 'Red & more',
      description: 'A public exhibition with three photos.',
      release: 'scheduled',
      date: '2020-05-01',
      time: '19:00',
      location: 'Gallery Vienna',
      visibility: 'public',
      video: 'https://youtu.be/dQw4w9WgXcQ',
      artists: [ana.id, ben.id],
      posters: [openPoster.id],
      gallery: [
        {
          file: photoA.id,
          name: 'Red wall',
          prints: [
            {
              label: 'A3 print',
              width: 30,
              height: 40,
              material: 'Rag paper',
              pricing: 'fixed',
              price: 120,
              copies: 3,
            },
            { label: 'Large', pricing: 'request' },
          ],
        },
        { file: photoB.id, name: 'Red sky', cover: true },
        { file: photoC.id, name: 'Red door' },
      ],
    },
    ...asAdmin,
  })
  await payload.create({
    collection: 'exhibitions',
    data: {
      slug: 'future-show',
      title: 'Future show',
      release: 'scheduled',
      date: '2099-03-01',
      time: '20:00',
      location: 'Somewhere',
      visibility: 'public',
      posters: [futurePoster.id],
    },
    ...asAdmin,
  })
  await payload.create({
    collection: 'exhibitions',
    data: {
      slug: 'locked-show',
      title: 'Locked show',
      release: 'scheduled',
      date: '2099-04-01',
      visibility: 'locked',
      posters: [lockedPoster.id],
      gallery: [{ file: lockedPhoto.id, name: 'Hidden' }],
    },
    ...asAdmin,
  })
  await payload.create({
    collection: 'exhibitions',
    data: {
      slug: 'link-show',
      title: 'Link show',
      release: 'comingSoon',
      visibility: 'link',
      gallery: [{ file: linkPhoto.id, name: 'Shared' }],
    },
    ...asAdmin,
  })
  await payload.create({
    collection: 'exhibitions',
    data: { slug: 'planning-show', title: 'Planning show', release: 'planning' },
    ...asAdmin,
  })

  await payload.create({
    collection: 'events',
    data: {
      title: 'Big party',
      slug: 'big-party',
      kind: 'party',
      status: 'published',
      date: '2099-02-01',
      time: '22:00',
      location: 'Club',
      posters: [partyPoster.id],
      description: 'Dance all night.',
      link: 'https://example.com/tickets',
      linkLabel: 'Tickets',
    },
    ...asAdmin,
  })
  await payload.create({
    collection: 'events',
    data: {
      title: 'Old premiere',
      slug: 'old-premiere',
      kind: 'premiere',
      status: 'published',
      date: '2020-06-01',
    },
    ...asAdmin,
  })
  await payload.create({
    collection: 'events',
    data: {
      title: 'Secret',
      slug: 'secret',
      kind: 'party',
      status: 'planning',
      date: '2099-01-01',
    },
    ...asAdmin,
  })

  const song = {
    artist: 'Artist',
    listenLinks: [
      { url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC' },
      { url: 'https://soundcloud.com/artist/track' },
    ],
  }

  await payload.create({
    collection: 'song-picks',
    data: {
      ...song,
      month: '2020-01',
      title: 'Current song',
      status: 'published',
      image: songImage.id,
      text: 'Why we like it.\n\nA lot.',
      references: [
        {
          title: 'Older reference',
          artist: 'Someone',
          role: 'sample',
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          note: 'The drums.',
        },
      ],
    },
    ...asAdmin,
  })
  await payload.create({
    collection: 'song-picks',
    data: { ...song, month: '2019-12', title: 'Earlier song', status: 'published' },
    ...asAdmin,
  })
  await payload.create({
    collection: 'song-picks',
    data: { ...song, month: '2019-11', title: 'Unpublished song', status: 'planning' },
    ...asAdmin,
  })

  return {
    photoId: String(photoA.id),
    lockedPhotoId: String(lockedPhoto.id),
    printId: String(openShow.gallery[0].prints[0].id),
  }
}
