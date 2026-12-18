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
import { formatOrderNumber, priceQuote } from '../../src/domain/shop/quote'
import { countryName, isCountryCode, isEuCountry } from '../../src/domain/shop/countries'
import {
  containedVat,
  roundMoney,
  shippingCost,
  shippingCountries,
  toCents,
  zoneFor,
  type ShopSettings,
} from '../../src/domain/shop/pricing'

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

describe('priceQuote', () => {
  const offer = (printId: string, price: number | null, copies: number | null) =>
    ({
      key: `show/5/${printId}`,
      exhibitionId: 1,
      printId,
      pricing: price === null ? 'request' : 'fixed',
      price,
      copies,
    }) as never
  const offers = new Map([
    ['show/5/a', offer('a', 50, null)],
    ['show/5/b', offer('b', 30, 2)],
    ['show/5/r', offer('r', null, null)],
  ])
  const item = (print: string, quantity = 1) => ({
    exhibition: 'show',
    photo: '5',
    print,
    quantity,
  })
  const open = { ...settings, enabled: true, vatNote: 'incl. VAT' } as ShopSettings
  const quote = (input: Partial<Parameters<typeof priceQuote>[0]>) =>
    priceQuote({ settings: open, items: [], offers, taken: new Map(), country: 'AT', ...input })

  it('adds up lines and shipping, with the VAT contained', () => {
    const result = quote({ items: [item('a', 2)] })

    assert.equal(result.subtotal, 100)
    assert.equal(result.shipping, 0)
    assert.equal(result.total, 100)
    assert.equal(result.vatAmount, 16.67)
    assert.equal(result.ok, true)
    assert.equal('copies' in result.lines[0], false, 'the stock stays on the server')
  })

  it('marks sold out, too many and "on request" lines', () => {
    const result = quote({
      items: [item('b', 3), item('r')],
      taken: new Map([['b', 1]]),
    })

    assert.deepEqual(
      result.lines.map((line) => line.problem),
      ['Only 1 copy left.', 'Price on request – this print cannot be ordered online.'],
    )
    assert.equal(result.message, 'Please check the marked items.')
    assert.equal(
      quote({ items: [item('b')], taken: new Map([['b', 2]]) }).lines[0].problem,
      'Sold out.',
    )
  })

  it('lists items that are no longer offered as missing', () => {
    assert.deepEqual(quote({ items: [item('gone')] }).missing, ['show/5/gone'])
  })

  it('names the first reason the checkout stays closed', () => {
    assert.equal(quote({ settings: settings }).message, 'The shop is closed at the moment.')
    assert.equal(quote({}).message, 'Your cart is empty.')
    assert.equal(
      quote({ items: [item('a')], country: null }).message,
      'Choose the country of delivery.',
    )
    assert.equal(
      quote({ items: [item('a')], country: 'FR' }).message,
      'Sorry, we do not ship to this country.',
    )
  })

  it('adds the customs note outside the EU', () => {
    assert.match(quote({ items: [item('a')], country: 'US' }).customsNote, /outside the EU/)
    assert.equal(quote({ items: [item('a')] }).customsNote, '')
  })
})
