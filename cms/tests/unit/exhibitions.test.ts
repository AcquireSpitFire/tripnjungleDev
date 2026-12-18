// Rules of exhibitions without a database
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { hasUpcomingDate } from '../../src/domain/exhibitions'
import type { Exhibition } from '../../src/payload-types'

const exhibition = (fields: Partial<Exhibition>) => fields as Exhibition

describe('hasUpcomingDate', () => {
  const now = new Date(2026, 5, 10, 15, 0)

  it('is true from the day itself on', () => {
    assert.equal(
      hasUpcomingDate(exhibition({ date: new Date(2026, 5, 10, 9).toISOString() }), now),
      true,
    )
    assert.equal(
      hasUpcomingDate(exhibition({ date: new Date(2026, 5, 9, 9).toISOString() }), now),
      false,
    )
  })

  it('is false without a fixed date', () => {
    const date = new Date(2026, 6, 1).toISOString()

    assert.equal(hasUpcomingDate(exhibition({ date: null }), now), false)
    assert.equal(hasUpcomingDate(exhibition({ date, release: 'comingSoon' }), now), false)
    assert.equal(hasUpcomingDate(exhibition({ date, release: 'scheduled' }), now), true)
  })
})
