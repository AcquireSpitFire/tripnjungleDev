// Release and visibility of exhibitions, the cover, the sections of the site
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import { coverRow } from '../../src/domain/cover'
import { isSectionShown, teaserImageIds, visibleSections } from '../../src/domain/sections'
import {
  contentIsOpen,
  getRelease,
  getVisibility,
  requestedSlug,
  SLUG_CONTEXT_KEY,
  toId,
} from '../../src/domain/visibility'

describe('visibility', () => {
  it('reads old entries from "locked"', () => {
    assert.equal(getVisibility({ locked: false }), 'public')
    assert.equal(getVisibility({ locked: true }), 'locked')
    assert.equal(getVisibility(null), 'locked')
    assert.equal(getVisibility({ visibility: 'link', locked: true }), 'link')
  })

  it('treats entries without release as scheduled', () => {
    assert.equal(getRelease({}), 'scheduled')
  })

  it('opens the content for public and link, never in planning', () => {
    assert.equal(contentIsOpen({ visibility: 'public' }), true)
    assert.equal(contentIsOpen({ visibility: 'link' }), true)
    assert.equal(contentIsOpen({ visibility: 'locked' }), false)
    assert.equal(contentIsOpen({ visibility: 'public', release: 'planning' }), false)
  })

  it('reads the requested slug from the context or the REST query', () => {
    assert.equal(requestedSlug({ context: { [SLUG_CONTEXT_KEY]: 'Show-1' } }), 'show-1')
    assert.equal(requestedSlug({ query: { where: { slug: { equals: 'a' } } } }), 'a')
    assert.equal(requestedSlug({ searchParams: new URLSearchParams('where[slug][equals]=b') }), 'b')
    assert.equal(requestedSlug({ context: { [SLUG_CONTEXT_KEY]: '../x' } }), null)
    assert.equal(requestedSlug(null), null)
  })

  it('takes the id of a reference or a populated document', () => {
    assert.equal(toId(3), 3)
    assert.equal(toId({ id: 'a' }), 'a')
    assert.equal(toId(''), null)
    assert.equal(toId(null), null)
  })
})

describe('cover', () => {
  it('is the ticked row, otherwise the first one', () => {
    const rows = [{ file: 1 }, { file: 2, cover: true }] as never

    assert.equal(coverRow({ gallery: rows })?.file, 2)
    assert.equal(coverRow({ gallery: [{ file: 1 }, { file: 2 }] as never })?.file, 1)
    assert.equal(coverRow({ gallery: [] }), null)
  })
})

describe('sections', () => {
  it('shows the defaults without settings, exhibitions always', () => {
    assert.deepEqual(
      visibleSections(null).map((section) => section.key),
      ['exhibitions', 'events', 'about'],
    )
    assert.equal(
      isSectionShown({ sections: [{ section: 'exhibitions', shown: false }] }, 'exhibitions'),
      true,
    )
  })

  it('follows the order and switches of the settings, ignoring unknown and duplicate rows', () => {
    const settings = {
      sections: [
        { section: 'radio', shown: true },
        { section: 'unknown', shown: true },
        { section: 'events', shown: false },
        { section: 'radio', shown: false },
      ],
    } as never

    assert.deepEqual(
      visibleSections(settings).map((section) => section.key),
      ['radio', 'exhibitions', 'about'],
    )
  })

  it('lists the teaser images of shown sections only', () => {
    const settings = {
      sections: [
        { section: 'events', shown: true, teaserImage: 7 },
        { section: 'radio', shown: false, teaserImage: 8 },
      ],
    } as never

    assert.deepEqual(teaserImageIds(settings), [7])
  })
})
