// Every request of the page snapshots (scripts/check-pages.ts): the pages, redirects, 404s, the
// sitemap and the JSON a visitor's browser loads. Add a request here for every new page.
import type { Context } from '../access/context'
import type { Fixture } from './fixture'

type PageRequest = {
  // File name of the snapshot
  name: string
  run: (t: Context, fixture: Fixture) => Promise<Response>
}

const BASE = 'http://localhost:3000'

// A route without parameters: GET(request)
function page(name: string, path: string, load: () => Promise<{ GET: Function }>): PageRequest {
  return {
    name,
    run: async () => (await load()).GET(new Request(BASE + path)),
  }
}

// A route with parameters: GET(request, { params })
function withParams(
  name: string,
  path: string,
  params: (fixture: Fixture) => Record<string, string>,
  load: () => Promise<{ GET: Function }>,
): PageRequest {
  return {
    name,
    run: async (_t, fixture) =>
      (await load()).GET(new Request(BASE + path), { params: Promise.resolve(params(fixture)) }),
  }
}

// A shop form route: POST with JSON from our own origin
function post(
  name: string,
  path: string,
  body: (fixture: Fixture) => unknown,
  load: () => Promise<{ POST: Function }>,
): PageRequest {
  return {
    name,
    run: async (_t, fixture) =>
      (await load()).POST(
        new Request(BASE + path, {
          method: 'POST',
          headers: { 'content-type': 'application/json', origin: BASE },
          body: JSON.stringify(body(fixture)),
        }),
      ),
  }
}

// A form sent without JavaScript: POST with form fields from our own origin
function form(
  name: string,
  path: string,
  fields: Record<string, string>,
  load: () => Promise<{ POST: Function }>,
): PageRequest {
  return {
    name,
    run: async () =>
      (await load()).POST(
        new Request(BASE + path, {
          method: 'POST',
          headers: { origin: BASE },
          body: new URLSearchParams(fields),
        }),
      ),
  }
}

// What public/js/data.js gets from the REST API, read the same way: as an anonymous visitor
function visitorApi(name: string, find: (t: Context) => Promise<unknown>): PageRequest {
  return {
    name,
    run: async (t) =>
      new Response(JSON.stringify(await find(t)), {
        headers: { 'content-type': 'application/json' },
      }),
  }
}

const exhibition = () => import('../../src/app/exhibition/[slug]/route')
const publicExhibitions = () => import('../../src/app/api/public/exhibitions/route')
const publicExhibition = () => import('../../src/app/api/public/exhibitions/[slug]/route')
const publicEvents = () => import('../../src/app/api/public/events/route')
const photo = () => import('../../src/app/exhibition/[slug]/photo/[photo]/route')
const artist = () => import('../../src/app/artist/[slug]/route')
const radioMonth = () => import('../../src/app/radio/[month]/route')
const shortLink = () => import('../../src/app/p/[id]/route')

export const PAGE_REQUESTS: PageRequest[] = [
  page('home', '/', () => import('../../src/app/route')),
  page('exhibitions', '/exhibitions', () => import('../../src/app/exhibitions/route')),
  page(
    'exhibitions-archive',
    '/exhibitions?view=archive',
    () => import('../../src/app/exhibitions/route'),
  ),
  page('archive-redirect', '/archive', () => import('../../src/app/archive/route')),
  page(
    'exhibition-html-redirect',
    '/exhibition.html?id=open-show',
    () => import('../../src/app/exhibition.html/route'),
  ),
  page('events', '/events', () => import('../../src/app/events/route')),
  page('about', '/about', () => import('../../src/app/about/route')),
  page('imprint', '/imprint', () => import('../../src/app/imprint/route')),
  page('privacy', '/privacy', () => import('../../src/app/privacy/route')),
  page('terms', '/terms', () => import('../../src/app/terms/route')),
  page('withdrawal', '/withdrawal', () => import('../../src/app/withdrawal/route')),
  page('cart', '/cart', () => import('../../src/app/cart/route')),
  page('order-thanks', '/order/thanks', () => import('../../src/app/order/thanks/route')),
  page('radio', '/radio', () => import('../../src/app/radio/route')),
  withParams('radio-current', '/radio/2020-01', () => ({ month: '2020-01' }), radioMonth),
  withParams('radio-earlier', '/radio/2019-12', () => ({ month: '2019-12' }), radioMonth),
  withParams('radio-unpublished', '/radio/2019-11', () => ({ month: '2019-11' }), radioMonth),
  withParams('radio-invalid', '/radio/nope', () => ({ month: 'nope' }), radioMonth),
  withParams('exhibition-open', '/exhibition/open-show', () => ({ slug: 'open-show' }), exhibition),
  withParams(
    'exhibition-future',
    '/exhibition/future-show',
    () => ({ slug: 'future-show' }),
    exhibition,
  ),
  withParams(
    'exhibition-locked',
    '/exhibition/locked-show',
    () => ({ slug: 'locked-show' }),
    exhibition,
  ),
  withParams('exhibition-link', '/exhibition/link-show', () => ({ slug: 'link-show' }), exhibition),
  withParams(
    'exhibition-planning',
    '/exhibition/planning-show',
    () => ({ slug: 'planning-show' }),
    exhibition,
  ),
  withParams('exhibition-invalid', '/exhibition/NOPE', () => ({ slug: 'NOPE' }), exhibition),
  withParams(
    'photo-open',
    '/exhibition/open-show/photo/X',
    (f) => ({ slug: 'open-show', photo: f.photoId }),
    photo,
  ),
  withParams(
    'photo-locked',
    '/exhibition/locked-show/photo/X',
    (f) => ({ slug: 'locked-show', photo: f.lockedPhotoId }),
    photo,
  ),
  withParams(
    'photo-wrong-exhibition',
    '/exhibition/future-show/photo/X',
    (f) => ({ slug: 'future-show', photo: f.photoId }),
    photo,
  ),
  withParams('short-link', '/p/X', (f) => ({ id: f.photoId }), shortLink),
  withParams('short-link-locked', '/p/X', (f) => ({ id: f.lockedPhotoId }), shortLink),
  withParams('artist-profile', '/artist/ana', () => ({ slug: 'ana' }), artist),
  withParams('artist-external', '/artist/ben', () => ({ slug: 'ben' }), artist),
  withParams('artist-missing', '/artist/nobody', () => ({ slug: 'nobody' }), artist),
  page('sitemap', '/sitemap.xml', () => import('../../src/app/sitemap.xml/route')),
  page('robots', '/robots.txt', () => import('../../src/app/robots.txt/route')),
  page(
    'shop-offers',
    '/shop/offers?exhibition=open-show',
    () => import('../../src/app/shop/offers/route'),
  ),
  page(
    'shop-offers-locked',
    '/shop/offers?exhibition=locked-show',
    () => import('../../src/app/shop/offers/route'),
  ),
  post(
    'shop-quote',
    '/shop/quote',
    (f) => ({
      items: [{ exhibition: 'open-show', photo: f.photoId, print: f.printId, quantity: 2 }],
      country: 'AT',
    }),
    () => import('../../src/app/shop/quote/route'),
  ),
  form(
    'withdrawal-unknown-order',
    '/withdrawal',
    { name: 'Buyer <b>', orderNumber: 'TJ-2026-99999', email: 'buyer@test.local' },
    () => import('../../src/app/withdrawal/route'),
  ),
  // The data of the pages (src/app/api/public/, read by public/js/data.js)
  page('api-public-exhibitions', '/api/public/exhibitions', publicExhibitions),
  ...['open-show', 'link-show', 'locked-show', 'planning-show', 'NOPE!'].map((slug) =>
    withParams(
      'api-public-exhibition-' + slug.replace(/\W/g, '').toLowerCase(),
      '/api/public/exhibitions/' + slug,
      () => ({ slug }),
      publicExhibition,
    ),
  ),
  page('api-public-events', '/api/public/events', publicEvents),
  page('api-public-events-from-2000', '/api/public/events?from=2000-01-01', publicEvents),
  // What the Payload REST API gives an anonymous visitor (open to anyone, but no page uses it)
  visitorApi('api-exhibitions', (t) =>
    t.payload.find({
      collection: 'exhibitions',
      depth: 1,
      limit: 100,
      sort: 'date',
      overrideAccess: false,
    }),
  ),
  visitorApi('api-events', (t) =>
    t.payload.find({ collection: 'events', depth: 1, limit: 100, overrideAccess: false }),
  ),
]
