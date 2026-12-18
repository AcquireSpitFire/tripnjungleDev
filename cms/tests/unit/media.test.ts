// Music links, YouTube ids and the image URLs of media
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { isPlaylistLink, parseMusicLink, validateMusicLink } from '../../src/lib/music-links'
import { absolute, imageUrl } from '../../src/lib/seo'
import { getYouTubeId } from '../../src/lib/youtube'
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
