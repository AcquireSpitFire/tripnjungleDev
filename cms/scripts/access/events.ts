// Access checks – Events (run by scripts/check-access.ts): who manages events, what visitors see,
// posters public only while the event is published, links and dates checked, the events page
import type { AnyDoc, Context } from './context'

export async function checkEvents(t: Context): Promise<void> {
  const { payload, check, fails, file, as } = t
  const { admin, manager, editor, reload, acceptTerms } = t.f

  console.log('Events')

  const eventManager: AnyDoc = await payload.create({
    collection: 'users',
    data: {
      email: 'events@test.local',
      password: 'events-password-1',
      role: 'manager',
      sections: ['events'],
    },
    ...as(admin),
  })

  await acceptTerms(eventManager)

  const upload = (user: AnyDoc) =>
    payload.create({
      collection: 'media',
      data: { alt: 'Event poster', rightsConfirmed: true },
      file: file(),
      ...as(user),
    }) as Promise<AnyDoc>

  const poster = await upload(eventManager)
  const base: AnyDoc = { kind: 'party', date: '2099-06-01', time: '22:00', location: 'Club' }

  await fails('an exhibition manager cannot create events', () =>
    payload.create({
      collection: 'events',
      data: { ...base, title: 'X', slug: 'x-manager' },
      ...as(manager),
    }),
  )
  await fails('an editor cannot create events', () =>
    payload.create({
      collection: 'events',
      data: { ...base, title: 'X', slug: 'x-editor' },
      ...as(editor),
    }),
  )

  const party: AnyDoc = await payload.create({
    collection: 'events',
    data: { ...base, title: 'Summer party', slug: 'summer-party', posters: [poster.id] },
    ...as(eventManager),
  })

  check('a new event starts in planning', party.status === 'planning', party.status)

  const visibleSlugs = async () =>
    (await payload.find({ collection: 'events', overrideAccess: false })).docs.map(
      (doc: AnyDoc) => doc.slug,
    )

  check('visitors do not see a planned event', !(await visibleSlugs()).includes('summer-party'))
  check('the poster of a planned event stays locked', (await reload(poster.id)).locked === true)

  const publish = (status: 'planning' | 'published') =>
    payload.update({
      collection: 'events',
      id: party.id,
      data: { status },
      ...as(eventManager),
    })

  await publish('published')
  check('visitors see a published event', (await visibleSlugs()).includes('summer-party'))
  check('publishing makes the poster public', (await reload(poster.id)).locked === false)

  await publish('planning')
  check('back to planning locks the poster again', (await reload(poster.id)).locked === true)

  // Links and dates
  for (const link of [
    'javascript:alert(1)',
    '//evil.example/x',
    'http://plain.example',
    'mailto:a@b.c',
  ]) {
    await fails(`the link "${link}" is refused`, () =>
      payload.update({ collection: 'events', id: party.id, data: { link }, ...as(eventManager) }),
    )
  }

  const withLinks: AnyDoc = await payload.update({
    collection: 'events',
    id: party.id,
    data: { link: 'https://tickets.example/summer' },
    ...as(eventManager),
  })
  const internal: AnyDoc = await payload.update({
    collection: 'events',
    id: party.id,
    data: { link: '/magazine' },
    ...as(eventManager),
  })

  check(
    'https links and addresses on the site are accepted',
    withLinks.link === 'https://tickets.example/summer' && internal.link === '/magazine',
  )
  await fails('"until" before the date is refused', () =>
    payload.update({
      collection: 'events',
      id: party.id,
      data: { endDate: '2099-05-01' },
      ...as(eventManager),
    }),
  )

  // Posters only from media the account may see
  const lockedOfAdmin = await upload(admin)

  await fails('an event manager cannot use a locked photo of someone else', () =>
    payload.create({
      collection: 'events',
      data: { ...base, title: 'Y', slug: 'y-locked', posters: [lockedOfAdmin.id] },
      ...as(eventManager),
    }),
  )

  const adminEvent: AnyDoc = await payload.create({
    collection: 'events',
    data: { ...base, title: 'Release', slug: 'release-night', posters: [lockedOfAdmin.id] },
    overrideAccess: true,
  })
  const seenPoster = await payload
    .findByID({ collection: 'media', id: lockedOfAdmin.id, ...as(eventManager) })
    .catch(() => null)

  check('event managers see the posters of every event', Boolean(seenPoster))
  check(
    'other accounts do not see a locked event poster',
    !(await payload
      .findByID({ collection: 'media', id: lockedOfAdmin.id, ...as(editor) })
      .catch(() => null)),
  )

  // Upcoming: still running counts, past does not
  await payload.update({
    collection: 'events',
    id: party.id,
    data: { status: 'published', link: '' },
    ...as(eventManager),
  })

  const past: AnyDoc = await payload.create({
    collection: 'events',
    data: {
      ...base,
      title: 'Old party',
      slug: 'old-party',
      date: '2000-01-01',
      status: 'published',
    },
    ...as(eventManager),
  })
  const running: AnyDoc = await payload.create({
    collection: 'events',
    data: {
      ...base,
      title: 'Long festival',
      slug: 'long-festival',
      date: '2000-01-01',
      endDate: '2099-12-31',
      status: 'published',
    },
    ...as(eventManager),
  })
  const { findUpcomingEvents } = await import('../../src/services/events')
  const upcoming = (await findUpcomingEvents(payload)).map((event) => event.slug)

  check(
    'upcoming events: future and still running ones, not past or planned ones',
    upcoming.includes('summer-party') &&
      upcoming.includes('long-festival') &&
      !upcoming.includes('old-party') &&
      !upcoming.includes('release-night'),
    upcoming,
  )

  const { GET: eventsPage } = await import('../../src/app/events/route')
  const html = await (await eventsPage(new Request('http://localhost/events'), {})).text()

  check(
    'the events page carries the published events as structured data',
    html.includes('"name":"Summer party"') && html.includes('"@type":"MusicEvent"'),
  )
  check('planned events are not in the events page', !html.includes('"name":"Release"'))

  const { GET: robots } = await import('../../src/app/robots.txt/route')

  check(
    'robots.txt lets search engines load the events',
    (await robots().text()).includes('Allow: /api/public/'),
  )

  // Deleting a published event locks its poster again
  await payload.delete({ collection: 'events', id: party.id, ...as(eventManager) })
  check(
    'deleting a published event locks its poster again',
    (await reload(poster.id)).locked === true,
  )

  for (const doc of [past, running, adminEvent]) {
    await payload.delete({ collection: 'events', id: doc.id, overrideAccess: true })
  }
}
