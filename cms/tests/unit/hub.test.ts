// The start page announcements: what "Coming up" shows, and which playlist releases and songs of
// the month are announced
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { dayOf } from '../../src/shared/dates'
import { chooseAnnouncements, comingUpItems } from '../../src/domain/coming-up'
import type { Event, Exhibition } from '../../src/payload-types'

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

describe('comingUpItems', () => {
  const exhibition = (fields: Partial<Exhibition>) =>
    ({ title: fields.slug, locked: false, posters: [], ...fields }) as Exhibition
  const event = (fields: Partial<Event>) =>
    ({ title: fields.slug, posters: [], ...fields }) as Event

  it('sorts by date, "Coming soon" last, and links only open exhibitions', () => {
    const items = comingUpItems({
      today: '2099-06-01',
      exhibitions: [
        exhibition({ slug: 'soon', release: 'comingSoon' }),
        exhibition({ slug: 'later', release: 'scheduled', date: '2099-07-01T10:00:00Z' }),
        exhibition({ slug: 'locked', locked: true, date: '2099-06-20T10:00:00Z' }),
      ],
      events: [event({ slug: 'party', kind: 'party', date: '2099-06-10T18:00:00Z' })],
      picks: [],
    })

    assert.deepEqual(
      items.map((item) => [item.title, item.kind, item.href]),
      [
        ['party', 'Party', null],
        ['locked', '', null],
        ['later', '', '/exhibition/later'],
        ['soon', '', '/exhibition/soon'],
      ],
    )
    assert.equal(items[3].dateLabel, 'Coming soon')
  })

  it('leaves a playlist release out in the week of another event', () => {
    const items = comingUpItems({
      today: '2099-06-08',
      exhibitions: [],
      events: [
        event({ slug: 'party', kind: 'party', date: '2099-06-08T18:00:00Z' }),
        event({ slug: 'mix', kind: 'playlist', date: '2099-06-10T10:00:00Z' }),
      ],
      picks: [],
    })

    assert.deepEqual(
      items.map((item) => item.title),
      ['party'],
    )
  })
})
