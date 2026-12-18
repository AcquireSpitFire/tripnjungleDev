// The start page announcements: what "Coming up" shows, and which playlist releases and songs of
// the month are announced
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { dayOf } from '../../src/shared/dates'
import {
  chooseAnnouncements,
  comingUp,
  eventAnnouncements,
  exhibitionAnnouncements,
  PRIORITY,
} from '../../src/domain/coming-up'
import type { Event, Exhibition } from '../../src/payload-types'

describe('dayOf', () => {
  it('gives the day in Vienna', () => {
    assert.equal(dayOf('2026-12-24T23:30:00Z'), '2026-12-25')
    assert.equal(dayOf('nonsense'), '')
  })
})

describe('chooseAnnouncements', () => {
  const always = (from: string, to = from) => ({
    priority: PRIORITY.always,
    days: { from, to },
    value: 'busy',
  })
  const playlist = (day: string) => ({
    priority: PRIORITY.playlist,
    days: { from: day, to: day },
    value: 'playlist',
  })
  const song = (day: string) => ({
    priority: PRIORITY.song,
    days: { from: day, to: day },
    value: 'song',
  })

  it('announces from 7 days before up to the day itself', () => {
    const choose = (today: string) => chooseAnnouncements(today, [playlist('2026-06-10')])

    assert.deepEqual(choose('2026-06-02'), [])
    assert.deepEqual(choose('2026-06-03'), ['playlist'])
    assert.deepEqual(choose('2026-06-10'), ['playlist'])
    assert.deepEqual(choose('2026-06-11'), [])
  })

  it('always shows the highest priority, also without a date', () => {
    assert.deepEqual(
      chooseAnnouncements('2026-01-01', [
        always('2030-01-01'),
        { priority: PRIORITY.always, days: null, value: 'soon' },
      ]),
      ['busy', 'soon'],
    )
  })

  it('leaves playlists out in a week with an exhibition or event', () => {
    assert.deepEqual(
      chooseAnnouncements('2026-06-08', [always('2026-06-05'), playlist('2026-06-10')]),
      ['busy'],
    )
  })

  it('leaves songs out in a week with a playlist release, even a hidden one', () => {
    assert.deepEqual(
      chooseAnnouncements('2026-05-30', [
        always('2026-05-28'),
        playlist('2026-05-29'),
        song('2026-06-01'),
      ]),
      ['busy'],
    )
  })

  it('shows a song in a quiet week', () => {
    assert.deepEqual(chooseAnnouncements('2026-05-30', [song('2026-06-01')]), ['song'])
  })
})

describe('comingUp', () => {
  const exhibition = (fields: Partial<Exhibition>) =>
    ({ title: fields.slug, locked: false, posters: [], ...fields }) as Exhibition
  const event = (fields: Partial<Event>) =>
    ({ title: fields.slug, posters: [], ...fields }) as Event

  it('sorts by date, "Coming soon" last, and links only open exhibitions', () => {
    const items = comingUp('2099-06-01', [
      ...exhibitionAnnouncements([
        exhibition({ slug: 'soon', release: 'comingSoon' }),
        exhibition({ slug: 'later', release: 'scheduled', date: '2099-07-01T10:00:00Z' }),
        exhibition({ slug: 'locked', locked: true, date: '2099-06-20T10:00:00Z' }),
      ]),
      ...eventAnnouncements([
        event({ slug: 'party', kind: 'party', date: '2099-06-10T18:00:00Z' }),
      ]),
    ])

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
    const items = comingUp(
      '2099-06-08',
      eventAnnouncements([
        event({ slug: 'party', kind: 'party', date: '2099-06-08T18:00:00Z' }),
        event({ slug: 'mix', kind: 'playlist', date: '2099-06-10T10:00:00Z' }),
      ]),
    )

    assert.deepEqual(
      items.map((item) => item.title),
      ['party'],
    )
  })
})
