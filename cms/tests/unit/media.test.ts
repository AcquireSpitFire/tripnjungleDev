// Music links, YouTube ids and the image URLs of media
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  isPlaylistLink,
  MUSIC_LINK_RULE,
  PLAYER_HOSTS,
  parseMusicLink,
  validateMusicLink,
} from '../../src/domain/music-links'
import {
  firstSize,
  sizeAndLarger,
  srcsetCandidates,
  srcsetValue,
} from '../../src/domain/media-sizes'
import { absolute, imageUrl } from '../../src/domain/media-url'
import { getYouTubeId } from '../../src/domain/youtube'
import {
  parseWatermarkFileName,
  watermarkFileName,
  watermarkSettings,
} from '../../src/domain/watermark'
import type { Media } from '../../src/payload-types'

describe('getYouTubeId', () => {
  it('reads every address form and bare ids', () => {
    for (const value of [
      'dQw4w9WgXcQ',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://youtu.be/dQw4w9WgXcQ',
      'https://www.youtube.com/embed/dQw4w9WgXcQ',
      'https://www.youtube.com/shorts/dQw4w9WgXcQ',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    ]) {
      assert.equal(getYouTubeId(value), 'dQw4w9WgXcQ', value)
    }
  })

  it('returns null for anything else', () => {
    assert.equal(getYouTubeId('https://example.com/watch?v=dQw4w9WgXcQ'), null)
    assert.equal(getYouTubeId(''), null)
  })
})

describe('parseMusicLink', () => {
  it('builds the Spotify player itself', () => {
    assert.deepEqual(
      parseMusicLink('https://open.spotify.com/intl-de/track/4uLU6hMCjMI75M1A2tKUQC?si=x'),
      {
        provider: 'spotify',
        embedUrl: 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC',
        openUrl: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
        height: 152,
      },
    )
  })

  it('accepts SoundCloud tracks but not its service pages', () => {
    assert.equal(parseMusicLink('https://soundcloud.com/artist/track')?.provider, 'soundcloud')
    assert.equal(parseMusicLink('https://soundcloud.com/discover/sets/x'), null)
  })

  it('accepts YouTube videos and playlists', () => {
    assert.equal(
      parseMusicLink('https://youtu.be/dQw4w9WgXcQ')?.embedUrl,
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0',
    )
    assert.equal(
      parseMusicLink('https://www.youtube.com/playlist?list=PL1234567890')?.embedUrl,
      'https://www.youtube-nocookie.com/embed/videoseries?list=PL1234567890',
    )
  })

  it('rejects other hosts', () => {
    assert.equal(parseMusicLink('https://evil.example/track/4uLU6hMCjMI75M1A2tKUQC'), null)
    assert.equal(parseMusicLink(42), null)
    assert.equal(validateMusicLink(''), true)
    assert.notEqual(validateMusicLink('https://evil.example'), true)
  })

  it('accepts playlists of the three services only', () => {
    assert.equal(isPlaylistLink('https://open.spotify.com/playlist/x'), true)
    assert.equal(isPlaylistLink('http://open.spotify.com/playlist/x'), false)
    assert.equal(isPlaylistLink('https://example.com/x'), false)
  })
})

describe('imageUrl', () => {
  const image = {
    mimeType: 'image/png',
    url: '/original.png',
    sizes: { thumb: { url: '/t.webp' }, medium: { url: '/m.webp' }, large: { url: null } },
  } as unknown as Media

  it('takes the requested size, then the others, the original last', () => {
    assert.equal(imageUrl(image, 'thumb'), '/t.webp')
    assert.equal(imageUrl(image, 'large'), '/m.webp')
    assert.equal(imageUrl({ ...image, sizes: {} } as Media), '/original.png')
  })

  it('has none for videos', () => {
    assert.equal(imageUrl({ ...image, mimeType: 'video/mp4' } as Media), null)
    assert.equal(imageUrl(null), null)
  })

  it('makes relative addresses absolute', () => {
    assert.equal(absolute('https://a.at', '/x'), 'https://a.at/x')
    assert.equal(absolute('https://a.at', 'https://b.at/x'), 'https://b.at/x')
    assert.equal(absolute('https://a.at', null), null)
  })
})

describe('media sizes', () => {
  const media = {
    sizes: {
      thumb: { url: '/t.webp', width: 400 },
      medium: { url: '/t.webp', width: 400 },
      large: { url: '/l.webp', width: 2000 },
    },
  } as unknown as Media

  it('picks the first size with a file in the given order', () => {
    assert.equal(firstSize(media, ['medium', 'large'])?.url, '/t.webp')
    assert.equal(firstSize({ sizes: {} } as Media, ['large']), null)
  })

  it('never picks a smaller size than asked for', () => {
    assert.deepEqual(sizeAndLarger('medium'), ['medium', 'large'])
  })

  it('lists the srcset candidates, each file once on request', () => {
    assert.equal(srcsetValue(srcsetCandidates(media)), '/t.webp 400w, /t.webp 400w, /l.webp 2000w')
    assert.equal(
      srcsetValue(srcsetCandidates(media, { unique: true })),
      '/t.webp 400w, /l.webp 2000w',
    )
  })
})

describe('watermark file names', () => {
  it('reads back what it writes, and nothing else', () => {
    const name = watermarkFileName(42, 'abcdef012345', 'medium')

    assert.equal(name, '42-abcdef012345-medium.webp')
    assert.deepEqual(parseWatermarkFileName(name), { id: 42, key: 'abcdef012345', size: 'medium' })
    assert.equal(parseWatermarkFileName('42-abcdef012345-original.webp'), null)
    assert.equal(parseWatermarkFileName('../42-abcdef012345-medium.webp'), null)
  })
})

describe('watermarkSettings', () => {
  it('keeps the values in their range', () => {
    assert.deepEqual(
      watermarkSettings({ watermarkOpacity: 99, watermarkSize: 1, watermarkPosition: 'tiled' }),
      { opacity: 60, size: 10, position: 'tiled' },
    )
    assert.deepEqual(watermarkSettings({}), { opacity: 18, size: 35, position: 'center' })
  })
})

describe('music providers', () => {
  it('give the players for the Content Security Policy and the rule for the admin', () => {
    assert.deepEqual(PLAYER_HOSTS, [
      'https://open.spotify.com',
      'https://w.soundcloud.com',
      'https://www.youtube-nocookie.com',
    ])
    assert.equal(
      MUSIC_LINK_RULE,
      'A link to a song on Spotify (open.spotify.com/track/…), SoundCloud (soundcloud.com/artist/track) or YouTube (youtube.com/watch?v=… or youtu.be/…). SoundCloud short links (on.soundcloud.com) do not work – open them and copy the full address.',
    )
  })

  it('accept playlist links only on the exact hosts', () => {
    assert.equal(isPlaylistLink('https://m.soundcloud.com/a/sets/b'), true)
    assert.equal(isPlaylistLink('https://openXspotify.com/playlist/x'), false)
    assert.equal(isPlaylistLink('https://evil.example/youtube.com/x'), false)
  })
})
