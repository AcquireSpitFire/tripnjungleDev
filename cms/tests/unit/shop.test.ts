// The rules of the shop that need no database: cart input, money, shipping, VAT
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  copiesLeft,
  isOffered,
  offerKey,
  offersOf,
  parseCartItems,
} from '../../src/domain/shop/offers'
import { formatOrderNumber } from '../../src/services/shop/checkout'
import { countryName, isCountryCode, isEuCountry } from '../../src/domain/shop/countries'
import {
  containedVat,
  roundMoney,
  shippingCost,
  shippingCountries,
  toCents,
  zoneFor,
  type ShopSettings,
} from '../../src/services/shop/settings'

const settings = {
  vatMode: 'included',
  vatRate: 20,
  zones: [
    { name: 'Austria', price: 5, freeFrom: 100, countries: ['AT'], deliveryTime: '' },
    { name: 'World', price: 20, freeFrom: null, countries: ['US', 'DE'], deliveryTime: '' },
  ],
} as unknown as ShopSettings

describe('parseCartItems', () => {
  it('merges lines of the same print and lower-cases the exhibition', () => {
    const items = parseCartItems([
      { exhibition: 'show', photo: 5, print: 'p1', quantity: 1 },
      { exhibition: 'show', photo: '5', print: 'p1', quantity: 2 },
    ])

    assert.equal(items?.length, 1)
    assert.equal(items?.[0].photo, '5')
  })

  it('rejects anything that is not a list of valid lines', () => {
    assert.equal(parseCartItems('x'), null)
    assert.equal(parseCartItems([null]), null)
    assert.equal(parseCartItems([{ exhibition: '../x', photo: '1', print: 'p' }]), null)
    assert.equal(parseCartItems([{ exhibition: 'a', photo: '1', print: 'p q' }]), null)
  })

  it('keys an offer by exhibition, photo and print', () => {
    assert.equal(offerKey('a', '1', 'p'), 'a/1/p')
  })

  it('offers only prints with a price or "on request"', () => {
    assert.equal(isOffered({ pricing: 'fixed', price: 10 }), true)
    assert.equal(isOffered({ pricing: 'request', price: null }), true)
    assert.equal(isOffered({ pricing: 'none', price: 10 }), false)
  })
})

describe('money and shipping', () => {
  it('rounds to cents', () => {
    assert.equal(roundMoney(0.1 + 0.2), 0.3)
    assert.equal(toCents(19.99), 1999)
  })

  it('finds the zone of a country', () => {
    assert.equal(zoneFor(settings, 'DE')?.name, 'World')
    assert.equal(zoneFor(settings, 'FR'), null)
  })

  it('ships for free from the threshold', () => {
    const [austria, world] = settings.zones

    assert.equal(shippingCost(austria, 99.99), 5)
    assert.equal(shippingCost(austria, 100), 0)
    assert.equal(shippingCost(world, 10_000), 20)
  })

  it('lists the shipping countries by name', () => {
    assert.deepEqual(
      shippingCountries(settings).map((country) => country.code),
      ['AT', 'DE', 'US'],
    )
  })

  it('computes the VAT contained in a gross amount', () => {
    assert.equal(containedVat(settings, 120), 20)
    assert.equal(containedVat({ ...settings, vatMode: 'smallBusiness' } as ShopSettings, 120), 0)
  })

  it('knows the countries', () => {
    assert.equal(isCountryCode('AT'), true)
    assert.equal(isCountryCode('XX'), false)
    assert.equal(isEuCountry('DE'), true)
    assert.equal(isEuCountry('US'), false)
    assert.equal(countryName('AT'), 'Austria')
  })

  it('formats order numbers with the year', () => {
    assert.equal(formatOrderNumber(12, '2026-03-01T10:00:00Z'), 'TJ-2026-00012')
  })
})

describe('offersOf', () => {
  const photo = { id: 5, mimeType: 'image/png', alt: 'Alt', sizes: { thumb: { url: '/t.webp' } } }
  const exhibition = {
    id: 1,
    slug: 'show',
    title: 'Show',
    visibility: 'public',
    artists: [{ name: 'Ana' }, { name: 'Ben' }],
    gallery: [
      {
        file: photo,
        name: 'Wall',
        prints: [
          {
            id: 'p1',
            label: 'A3',
            pricing: 'fixed',
            price: 120,
            copies: 2.7,
            width: 30,
            height: 40,
          },
          { id: 'p2', label: 'Large', pricing: 'request' },
          { id: 'p3', label: 'Hidden', pricing: 'none' },
        ],
      },
      { file: { id: 6, mimeType: 'video/mp4' }, prints: [{ id: 'p4', pricing: 'request' }] },
    ],
  } as never

  it('lists the offered prints of photos with their details', () => {
    const offers = offersOf(exhibition, 'https://a.at')

    assert.deepEqual(
      offers.map((offer) => [offer.key, offer.price, offer.copies, offer.size, offer.artistName]),
      [
        ['show/5/p1', 120, 2, '30 × 40 cm', 'Ana, Ben'],
        ['show/5/p2', null, null, '', 'Ana, Ben'],
      ],
    )
    assert.equal(offers[0].thumbUrl, 'https://a.at/t.webp')
  })

  it('offers nothing of a locked exhibition, except in the preview', () => {
    const locked = { ...(exhibition as object), visibility: 'locked' } as never

    assert.deepEqual(offersOf(locked, ''), [])
    assert.equal(offersOf(locked, '', { preview: true }).length, 2)
  })

  it('counts the copies left', () => {
    const taken = new Map([['p1', 2]])

    assert.equal(copiesLeft({ copies: 3, printId: 'p1' }, taken), 1)
    assert.equal(copiesLeft({ copies: 1, printId: 'p1' }, taken), 0)
    assert.equal(copiesLeft({ copies: null, printId: 'p1' }, taken), null)
  })
})
