// Access checks – Radio (run by scripts/check-access.ts): music links, who manages the radio,
// what visitors see, the image public only while published, the pages /radio and /radio/<month>,
// consent before any player, the Content Security Policy
import type { AnyDoc, Context } from './context'

export async function checkRadio(t: Context): Promise<void> {
  const { payload, check, fails, file, as } = t
  const { admin, manager, reload, acceptTerms } = t.f

  console.log('Radio')

  // Music links: only the three services, addresses built from the recognised parts
  const { parseMusicLink, isPlaylistLink } = await import('../../src/domain/music-links')
  const spotify = parseMusicLink(
    'https://open.spotify.com/intl-de/track/4uLU6hMCjMI75M1A2tKUQC?si=x',
  )
  const soundcloud = parseMusicLink('https://soundcloud.com/Some-Artist/a-track?utm=x')
  const youtube = parseMusicLink('https://youtu.be/dQw4w9WgXcQ')

  check(
    'Spotify, SoundCloud and YouTube links are recognised',
    spotify?.embedUrl === 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC' &&
      soundcloud?.openUrl === 'https://soundcloud.com/some-artist/a-track' &&
      Boolean(soundcloud?.embedUrl.startsWith('https://w.soundcloud.com/player/?url=')) &&
      youtube?.embedUrl === 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
    [spotify, soundcloud, youtube],
  )
  check(
    'other links are refused',
    [
      'javascript:alert(1)',
      'https://evil.example/open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
      'http://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
      'https://on.soundcloud.com/abc',
      'https://soundcloud.com/discover',
      'https://evil.example/watch?v=dQw4w9WgXcQ&youtube.com/watch?v=dQw4w9WgXcQ',
    ].every((link) => parseMusicLink(link) === null),
  )
  check(
    'playlists only on the three services',
    isPlaylistLink('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M') &&
      isPlaylistLink('https://www.youtube.com/playlist?list=PL123') &&
      !isPlaylistLink('https://evil.example/playlist') &&
      !isPlaylistLink('javascript:alert(1)'),
  )
  check(
    'playlists of all three services can be played',
    parseMusicLink('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M')?.embedUrl ===
      'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M' &&
      Boolean(parseMusicLink('https://soundcloud.com/tripnjungle/sets/radio')?.embedUrl) &&
      parseMusicLink('https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG')
        ?.embedUrl ===
        'https://www.youtube-nocookie.com/embed/videoseries?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG' &&
      parseMusicLink('https://www.youtube.com/playlist?list=<script>') === null,
  )

  // Who manages the radio
  const radioManager: AnyDoc = await payload.create({
    collection: 'users',
    data: {
      email: 'radio@test.local',
      password: 'radio-password-1',
      role: 'manager',
      sections: ['radio'],
    },
    ...as(admin),
  })

  await acceptTerms(radioManager)

  const base: AnyDoc = {
    title: 'Song',
    artist: 'Artist',
    listenLinks: [{ url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC' }],
  }

  await fails('an exhibition manager cannot create songs of the month', () =>
    payload.create({
      collection: 'song-picks',
      data: { ...base, month: '2090-01' },
      ...as(manager),
    }),
  )
  await fails('a radio manager cannot change the Site settings', () =>
    payload.updateGlobal({ slug: 'site', data: { aboutText: 'x' }, ...as(radioManager) }),
  )

  const radioSettings: AnyDoc = await payload.updateGlobal({
    slug: 'radio-settings',
    data: {
      intro: 'Our <favourite> songs.',
      playlistSpotify: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
    },
    ...as(radioManager),
  })

  check(
    'a radio manager changes the radio settings',
    radioSettings.intro === 'Our <favourite> songs.',
  )
  await fails('a playlist on another site is refused', () =>
    payload.updateGlobal({
      slug: 'radio-settings',
      data: { playlistSoundcloud: 'https://evil.example/list' },
      ...as(radioManager),
    }),
  )

  // Validation of a pick
  for (const [name, data] of [
    ['a month like "2026-13" is refused', { month: '2026-13' }],
    [
      'a listen link to another site is refused',
      { month: '2090-02', listenLinks: [{ url: 'https://evil.example/x' }] },
    ],
    [
      'two links to the same service are refused',
      {
        month: '2090-03',
        listenLinks: [
          { url: 'https://youtu.be/dQw4w9WgXcQ' },
          { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' },
        ],
      },
    ],
    ['a pick needs a listen link', { month: '2090-04', listenLinks: [] }],
  ] as [string, AnyDoc][]) {
    await fails(name, () =>
      payload.create({ collection: 'song-picks', data: { ...base, ...data }, ...as(radioManager) }),
    )
  }

  // Pages: section off → 404
  const setSections = (sections: AnyDoc[]) =>
    payload.updateGlobal({ slug: 'site', data: { sections }, ...as(admin) })
  const { GET: radioPage } = await import('../../src/app/radio/route')
  const { GET: monthPage } = await import('../../src/app/radio/[month]/route')
  const monthHtml = (month: string) =>
    monthPage(new Request('http://localhost:3000/radio/' + month), {
      params: Promise.resolve({ month }),
    })

  await setSections([])
  check('the radio is hidden until it is switched on', (await radioPage()).status === 404)

  await setSections([{ section: 'radio', shown: true }])
  check(
    'switched on without songs it says so',
    (await (await radioPage()).text()).includes('The first song of the month is coming soon.'),
  )

  // Two published picks and a planned one
  const image: AnyDoc = await payload.create({
    collection: 'media',
    data: { alt: 'Cover', rightsConfirmed: true },
    file: file(),
    ...as(radioManager),
  })
  const older: AnyDoc = await payload.create({
    collection: 'song-picks',
    data: {
      ...base,
      month: '2001-05',
      title: 'Older song',
      status: 'published',
      text: 'Old text.',
    },
    ...as(radioManager),
  })
  const newest: AnyDoc = await payload.create({
    collection: 'song-picks',
    data: {
      month: '2001-06',
      title: 'Newest <song>',
      artist: 'Band',
      status: 'planning',
      image: image.id,
      listenLinks: [
        { url: 'https://soundcloud.com/band/newest' },
        { url: 'https://youtu.be/dQw4w9WgXcQ' },
      ],
      text: '## Where it comes from\n\nBuilt on [1] and [2], not on [7].\n\n- a list',
      references: [
        {
          title: 'The original',
          artist: 'Someone',
          role: 'original',
          url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
          note: 'From 1979.',
        },
        { title: 'A sample', role: 'sample' },
      ],
    },
    ...as(radioManager),
  })
  const planned: AnyDoc = await payload.create({
    collection: 'song-picks',
    data: { ...base, month: '2001-07', title: 'Secret song' },
    ...as(radioManager),
  })

  check('the image of a planned pick stays locked', (await reload(image.id)).locked === true)

  await payload.update({
    collection: 'song-picks',
    id: newest.id,
    data: { status: 'published' },
    ...as(radioManager),
  })
  check('publishing makes the image public', (await reload(image.id)).locked === false)

  const html = await (await radioPage()).text()

  check(
    'the newest published pick is the song of the month',
    html.indexOf('Song of the month · June 2001') > 0 &&
      html.indexOf('Newest &lt;song&gt;') < html.indexOf('Older song'),
  )
  check('a planned pick is not on the page', !html.includes('Secret song'))
  check(
    'values are escaped',
    !html.includes('<song>') && html.includes('Our &lt;favourite&gt; songs.'),
  )
  check(
    'the player is a placeholder with a link, nothing loaded from the service',
    html.includes('data-provider="soundcloud"') &&
      html.includes('href="https://soundcloud.com/band/newest"') &&
      !html.includes('<iframe'),
  )
  check(
    'further links appear as "Also on"',
    html.includes('Also on <a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ"'),
  )
  check(
    'the text: headings, lists and [n] links to existing reference songs only',
    html.includes('<h3>Where it comes from</h3>') &&
      html.includes('<ul><li>a list</li></ul>') &&
      html.includes('href="#ref-2001-06-1">[1]</a>') &&
      html.includes('href="#ref-2001-06-2">[2]</a>') &&
      html.includes('not on [7]'),
  )
  check(
    'reference songs with role, note and a player on "Listen"',
    html.includes('id="ref-2001-06-1"') &&
      html.includes('From 1979.') &&
      html.includes('data-provider="spotify"') &&
      html.includes('data-lazy="true"'),
  )
  check(
    'earlier songs link to their own page',
    html.includes('href="/radio/2001-05"') && html.includes('Earlier songs of the month'),
  )
  check(
    'the playlist gets a preview player (placeholder) and its link',
    html.includes('data-embed="https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M"') &&
      html.includes('href="https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M"') &&
      html.includes('id="playlists_title"'),
  )
  check(
    'structured data: MusicRecording based on the reference songs',
    html.includes('"@type":"MusicRecording"') && html.includes('"isBasedOn"'),
  )

  const single = await monthHtml('2001-05')
  const singleHtml = await single.text()

  check(
    'a pick has its own page with its own address',
    single.status === 200 &&
      singleHtml.includes('rel="canonical" href="http://localhost:3000/radio/2001-05"') &&
      singleHtml.includes('Older song') &&
      singleHtml.includes('All songs of the month'),
  )
  check('a planned month answers 404', (await monthHtml('2001-07')).status === 404)
  check('an invalid month answers 404', (await monthHtml('../admin')).status === 404)

  // A song published ahead of its month: announced on the start page, not out on the radio yet
  const coming: AnyDoc = await payload.create({
    collection: 'song-picks',
    data: { ...base, month: '2090-08', title: 'Coming song', status: 'published' },
    ...as(radioManager),
  })

  check(
    'a song of a coming month is not on /radio before the 1st of its month',
    !(await (await radioPage()).text()).includes('Coming song') &&
      (await monthHtml('2090-08')).status === 404,
  )

  const { GET: sitemap } = await import('../../src/app/sitemap.xml/route')
  const sitemapXml = await (await sitemap()).text()

  check(
    'the sitemap lists /radio and the songs that are out, not planned or coming ones',
    sitemapXml.includes('/radio</loc>') &&
      sitemapXml.includes('/radio/2001-05</loc>') &&
      sitemapXml.includes('/radio/2001-06</loc>') &&
      !sitemapXml.includes('/radio/2001-07</loc>') &&
      !sitemapXml.includes('/radio/2090-08</loc>'),
  )

  await payload.delete({ collection: 'song-picks', id: coming.id, overrideAccess: true })

  const { GET: privacy } = await import('../../src/app/privacy/route')
  const privacyResponse = await privacy()
  const privacyHtml = await privacyResponse.text()
  const csp = privacyResponse.headers.get('content-security-policy') || ''

  check(
    'the privacy policy names Spotify and SoundCloud with a reset button each',
    privacyHtml.includes('data-reset-consent="spotify"') &&
      privacyHtml.includes('data-reset-consent="soundcloud"'),
  )
  check(
    'the security policy allows exactly the players of the three services',
    /frame-src https:\/\/open\.spotify\.com https:\/\/w\.soundcloud\.com https:\/\/www\.youtube-nocookie\.com https:\/\/www\.youtube\.com;/.test(
      csp,
    ),
    csp,
  )

  await payload.delete({ collection: 'song-picks', id: newest.id, ...as(radioManager) })
  check('deleting a published pick locks its image again', (await reload(image.id)).locked === true)

  // Clean up for the areas after this one
  for (const doc of [older, planned]) {
    await payload.delete({ collection: 'song-picks', id: doc.id, overrideAccess: true })
  }

  await setSections([])
}
