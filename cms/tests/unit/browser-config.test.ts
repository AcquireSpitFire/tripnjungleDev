// The values the browser modules get from the server (src/web/browser-config.ts → public/js/config.js)
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { parseMusicLink, PLAYER_PREFIXES } from '../../src/domain/music-links'
import { BROWSER_CONFIG, browserConfigJson } from '../../src/web/browser-config'

describe('browser config', () => {
  it('lets the radio load every player the server builds', () => {
    const links = [
      'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
      'https://soundcloud.com/artist/track',
      'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      'https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG',
    ]

    for (const link of links) {
      const embed = parseMusicLink(link)?.embedUrl ?? ''

      assert.ok(
        PLAYER_PREFIXES.some((prefix) => embed.startsWith(prefix)),
        `${embed} starts with a player prefix`,
      )
    }
  })

  it('names every kind of event', () => {
    assert.equal(BROWSER_CONFIG.eventKinds.party, 'Party')
    assert.equal(BROWSER_CONFIG.eventKinds.other, '')
  })

  it('cannot end its script element', () => {
    assert.ok(!browserConfigJson().toString().includes('<'))
    assert.deepEqual(JSON.parse(browserConfigJson().toString()), BROWSER_CONFIG)
  })
})
