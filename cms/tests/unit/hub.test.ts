// The start page announcements: which playlist releases and songs of the month are shown
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { dayOf } from '../../src/shared/dates'
import { chooseAnnouncements } from '../../src/web/hub'

describe('dayOf', () => {
  it('gives the day in Vienna', () => {
    assert.equal(dayOf('2026-12-24T23:30:00Z'), '2026-12-25')
    assert.equal(dayOf('nonsense'), '')
  })
})

describe('chooseAnnouncements', () => {
  const playlist = { day: '2026-06-10' }
  const song = { day: '2026-06-01' }

  it('announces from 7 days before up to the day itself', () => {
    const choose = (today: string) =>
      chooseAnnouncements({ today, busy: [], playlists: [playlist], songs: [] }).playlists

    assert.deepEqual(choose('2026-06-02'), [])
    assert.deepEqual(choose('2026-06-03'), [playlist])
    assert.deepEqual(choose('2026-06-10'), [playlist])
    assert.deepEqual(choose('2026-06-11'), [])
  })

  it('leaves playlists out in a week with an exhibition or event', () => {
    const result = chooseAnnouncements({
      today: '2026-06-08',
      busy: [{ from: '2026-06-05', to: '2026-06-05' }],
      playlists: [playlist],
      songs: [],
    })

    assert.deepEqual(result.playlists, [])
  })

  it('leaves songs out in a week with a playlist release, even a hidden one', () => {
    const result = chooseAnnouncements({
      today: '2026-05-30',
      busy: [{ from: '2026-05-28', to: '2026-05-28' }],
      playlists: [{ day: '2026-05-29' }],
      songs: [song],
    })

    assert.deepEqual(result, { playlists: [], songs: [] })
  })

  it('shows a song in a quiet week', () => {
    assert.deepEqual(
      chooseAnnouncements({ today: '2026-05-30', busy: [], playlists: [], songs: [song] }).songs,
      [song],
    )
  })
})
