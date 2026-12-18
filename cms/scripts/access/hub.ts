// Access checks – Start page as hub (run by scripts/check-access.ts): the poster of what comes
// next, "Coming up" with exhibitions and events, the announcements of playlist releases and songs
// of the month (lower priority), the section tiles – and that none of it shows what visitors may
// not see
import type { AnyDoc, Context } from './context'

export async function checkHub(t: Context): Promise<void> {
  const { payload, check, file, as } = t
  const { admin } = t.f

  console.log('Start page')

  const { GET: home } = await import('../../src/app/route')
  const homeHtml = async () => (await home()).text()
  const setSections = (sections: AnyDoc[]) =>
    payload.updateGlobal({ slug: 'site', data: { sections }, ...as(admin) })
  const upload = (alt: string) =>
    payload.create({
      collection: 'media',
      data: { alt, rightsConfirmed: true },
      file: file(),
      ...as(admin),
    }) as Promise<AnyDoc>

  const partyPoster = await upload('Hub party poster')
  const lockedPoster = await upload('Hub locked poster')
  const openPoster = await upload('Hub open poster')
  const teaser = await upload('Teaser')

  const created: { collection: 'events' | 'exhibitions' | 'song-picks'; id: number | string }[] = []
  const create = async (collection: 'events' | 'exhibitions' | 'song-picks', data: AnyDoc) => {
    const doc: AnyDoc = await payload.create({ collection, data, ...as(admin) })

    created.push({ collection, id: doc.id })

    return doc
  }

  await create('events', {
    title: 'Hub party',
    slug: 'hub-party',
    kind: 'party',
    status: 'published',
    date: '2099-01-01',
    posters: [partyPoster.id],
  })
  await create('exhibitions', {
    title: 'Hub locked',
    slug: 'hub-locked',
    release: 'scheduled',
    date: '2099-01-02',
    visibility: 'locked',
    posters: [lockedPoster.id],
  })
  await create('exhibitions', {
    title: 'Hub open',
    slug: 'hub-open',
    release: 'scheduled',
    date: '2099-01-03',
    visibility: 'public',
    video: 'https://youtu.be/dQw4w9WgXcQ',
    posters: [openPoster.id],
  })
  await create('events', {
    title: '<b>Hub talk</b>',
    slug: 'hub-talk',
    kind: 'premiere',
    status: 'published',
    date: '2099-01-04',
  })
  await create('events', {
    title: 'Hub secret',
    slug: 'hub-secret',
    kind: 'party',
    status: 'planning',
    date: '2099-01-01',
  })

  await setSections([])

  const html = await homeHtml()
  const front = html.slice(html.indexOf('id="front_poster"'), html.indexOf('id="slideshow"'))
  const comingUp = html.slice(html.indexOf('class="coming_up"'), html.indexOf('class="sections"'))

  check(
    'the earliest upcoming item with a poster is the large poster (also an event)',
    front.includes('alt="Hub party poster"') && front.includes('fetchpriority="high"'),
  )
  check(
    '"Coming up" lists the other exhibitions and events by date',
    comingUp.indexOf('Hub locked') > 0 &&
      comingUp.indexOf('Hub locked') < comingUp.indexOf('Hub open') &&
      comingUp.indexOf('Hub open') < comingUp.indexOf('Hub talk') &&
      !comingUp.includes('alt="Hub party poster"'),
  )
  check(
    'a locked exhibition shows its poster without a link',
    comingUp.includes('alt="Hub locked poster"') && !html.includes('href="/exhibition/hub-locked"'),
  )
  check(
    'an open exhibition with a video opens its intro from the poster',
    comingUp.includes('href="/exhibition/hub-open" data-id="hub-open" data-intro="true"'),
  )
  check(
    'an event without poster gets its kind and date in the caption',
    comingUp.includes('Video premiere · &lt;b&gt;Hub talk&lt;/b&gt; · 4 January 2099') &&
      comingUp.includes('class="upcoming_placeholder"'),
  )
  check('titles are escaped', !html.includes('<b>Hub talk</b>'))
  check('a planned event is not on the start page', !html.includes('Hub secret'))
  check('"Coming up" links to all events', comingUp.includes('href="/events"'))

  // Section Events switched off: no events, no link to them
  await setSections([{ section: 'events', shown: false }])

  const withoutEvents = await homeHtml()

  check(
    'with Events switched off the start page shows no events',
    !withoutEvents.includes('Hub party') &&
      !withoutEvents.includes('Hub talk') &&
      withoutEvents.includes('Hub open') &&
      !withoutEvents.includes('All events'),
  )
  check('… and no Events tile', !withoutEvents.includes('class="tile" href="/events"'))

  // Tiles: order, teaser text and image
  await setSections([
    { section: 'radio', shown: true, teaserText: 'What <we> listen to', teaserImage: teaser.id },
    { section: 'events', shown: true },
  ])

  const tilesHtml = await homeHtml()
  const tiles = tilesHtml.slice(tilesHtml.indexOf('class="sections"'))

  check(
    'the tiles follow the order of Site settings',
    tiles.indexOf('href="/radio"') > 0 &&
      tiles.indexOf('href="/radio"') < tiles.indexOf('href="/events"') &&
      tiles.indexOf('href="/events"') < tiles.indexOf('href="/exhibitions"'),
  )
  check(
    'About has no tile (the footer links it) but stays in the menu',
    !tiles.includes('class="tile" href="/about"') &&
      tilesHtml.includes('<li><a href="/about">About</a></li>'),
  )
  check('a tile shows its teaser text, escaped', tiles.includes('What &lt;we&gt; listen to'))
  // The generated sizes carry the name without its extension (test-1-40x30.webp)
  check(
    'a tile shows its teaser image',
    tiles.includes('<img src=') && tiles.includes(String(teaser.filename).replace(/\.[^.]+$/, '')),
  )

  // Announcements with a lower priority: the rule with fixed dates
  const { chooseAnnouncements, PRIORITY } = await import('../../src/domain/coming-up')
  const announce = (today: string, busy: { from: string; to: string }[], withPlaylist = true) => {
    const day = { from: '2027-02-01', to: '2027-02-01' }
    const shown = chooseAnnouncements(today, [
      ...busy.map((days) => ({ priority: PRIORITY.always, days, value: 'busy' })),
      ...(withPlaylist ? [{ priority: PRIORITY.playlist, days: day, value: 'playlist' }] : []),
      { priority: PRIORITY.song, days: day, value: 'song' },
    ])
    const count = (value: string) => shown.filter((shownValue) => shownValue === value).length

    return `${count('playlist')}/${count('song')}`
  }

  check(
    'a playlist release is announced in its week and outranks the song of the month',
    announce('2027-01-28', []) === '1/0',
    announce('2027-01-28', []),
  )
  check(
    'a song of the month is announced in its week when nothing else happens',
    announce('2027-01-28', [], false) === '0/1' && announce('2027-02-01', [], false) === '0/1',
  )
  check(
    'not earlier than seven days before and not after its day',
    announce('2027-01-24', [], false) === '0/0' &&
      announce('2027-01-25', [], false) === '0/1' &&
      announce('2027-02-02', [], false) === '0/0',
  )
  check(
    'an exhibition or event in that week hides both announcements',
    announce('2027-01-28', [{ from: '2027-01-30', to: '2027-01-30' }]) === '0/0' &&
      announce('2027-01-28', [{ from: '2027-01-20', to: '2027-01-26' }]) === '0/0',
  )
  check(
    'events after the day or before the week do not count',
    announce('2027-01-28', [
      { from: '2027-02-05', to: '2027-02-05' },
      { from: '2027-01-10', to: '2027-01-24' },
    ]) === '1/0',
  )

  // And on the real start page: a playlist release three days from today
  const { todayInVienna } = await import('../../src/shared/dates')
  const inDays = (days: number) => {
    const date = new Date(`${todayInVienna()}T12:00:00Z`)

    date.setUTCDate(date.getUTCDate() + days)

    return date.toISOString().slice(0, 10)
  }

  await setSections([])

  const playlistRelease = await create('events', {
    title: 'Hub playlist',
    slug: 'hub-playlist',
    kind: 'playlist',
    status: 'published',
    date: inDays(3),
  })
  const quietHome = await homeHtml()

  check(
    'in a quiet week the start page announces the playlist release',
    quietHome.includes('Playlist release · Hub playlist'),
  )

  const party = await create('events', {
    title: 'Hub week party',
    slug: 'hub-week-party',
    kind: 'party',
    status: 'published',
    date: inDays(1),
  })
  const busyHome = await homeHtml()

  check(
    'an event in the same week takes its place',
    busyHome.includes('Hub week party') && !busyHome.includes('Hub playlist'),
  )
  const { GET: eventsPage } = await import('../../src/app/events/route')
  const eventsHtml = await (await eventsPage(new Request('http://localhost/events'), {})).text()

  check(
    'the playlist release stays listed on /events',
    Boolean(playlistRelease && party) && eventsHtml.includes('"name":"Hub playlist"'),
  )

  // Clean up for the areas after this one
  await setSections([])

  for (const doc of created) {
    await payload.delete({ collection: doc.collection, id: doc.id, overrideAccess: true })
  }

  created.length = 0

  // The song of the month on the start page
  const songImage = await upload('Song cover')
  const comingSoonPoster = await upload('Coming soon poster')

  await setSections([{ section: 'radio', shown: true }])
  await payload.updateGlobal({
    slug: 'radio-settings',
    data: { playlistSpotify: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M' },
    ...as(admin),
  })

  // No song yet, nothing dated: the playlists alone are the top
  const onlyPlaylists = await homeHtml()

  check(
    'in a quiet time without a song the playlists are the top of the start page',
    onlyPlaylists.includes('class="radio_playlists"') &&
      onlyPlaylists.includes('data-embed="https://open.spotify.com/embed/playlist/') &&
      !onlyPlaylists.includes('class="radio_feature"') &&
      !onlyPlaylists.includes('id="front_poster"'),
  )

  await create('song-picks', {
    month: '2001-01',
    title: 'Hub song',
    artist: 'Hub band',
    status: 'published',
    image: songImage.id,
    listenLinks: [{ url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC' }],
  })
  await create('exhibitions', {
    title: 'Hub soon',
    slug: 'hub-soon',
    release: 'comingSoon',
    visibility: 'locked',
    posters: [comingSoonPoster.id],
  })

  const radioTop = await homeHtml()
  const radioAt = radioTop.indexOf('class="radio_feature"')

  check(
    'without a dated exhibition or event the song of the month is the top of the start page',
    radioAt > 0 &&
      !radioTop.includes('id="front_poster"') &&
      radioTop.includes('Song of the month · January 2001') &&
      radioTop.includes('data-provider="spotify"') &&
      radioAt < radioTop.indexOf('class="coming_up"'),
  )
  check(
    '… and an undated "coming soon" poster moves to "Coming up"',
    radioTop.slice(radioTop.indexOf('class="coming_up"')).includes('alt="Coming soon poster"'),
  )
  check(
    '… with the playlists right below the song',
    radioAt < radioTop.indexOf('class="radio_playlists"') &&
      radioTop.indexOf('class="radio_playlists"') < radioTop.indexOf('class="coming_up"'),
  )

  await create('events', {
    title: 'Hub dated party',
    slug: 'hub-dated-party',
    kind: 'party',
    status: 'published',
    date: '2099-03-03',
    posters: [partyPoster.id],
  })

  const radioBelow = await homeHtml()

  check(
    'with a dated event its poster comes first, the song of the month right below it',
    radioBelow.indexOf('id="front_poster"') > 0 &&
      radioBelow.indexOf('id="front_poster"') < radioBelow.indexOf('class="radio_feature"') &&
      radioBelow.indexOf('class="radio_feature"') < radioBelow.indexOf('class="coming_up"'),
  )
  check(
    '… and without the playlists (an event is coming)',
    !radioBelow.includes('class="radio_playlists"'),
  )

  await setSections([{ section: 'radio', shown: false }])
  check(
    'with the radio switched off there is no song on the start page',
    !(await homeHtml()).includes('class="radio_feature"'),
  )

  await setSections([])
  await payload.updateGlobal({
    slug: 'radio-settings',
    data: { playlistSpotify: '' },
    ...as(admin),
  })

  for (const doc of created) {
    await payload.delete({ collection: doc.collection, id: doc.id, overrideAccess: true })
  }
}
