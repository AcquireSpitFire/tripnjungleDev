// Access checks – /api/public/ (run by scripts/check-access.ts): the data of the pages shows a
// visitor only what a visitor may see, and the login counts only in the admin preview (?preview)
import { GET as eventsRoute } from '../../src/app/api/public/events/route'
import { GET as oneRoute } from '../../src/app/api/public/exhibitions/[slug]/route'
import { GET as listRoute } from '../../src/app/api/public/exhibitions/route'
import type { AnyDoc, Context } from './context'

export async function checkPublicApi(t: Context): Promise<void> {
  const { payload, check, file, as } = t

  console.log('Public API (/api/public/)')

  const admin: AnyDoc = await payload.create({
    collection: 'users',
    data: { email: 'api-admin@test.local', password: 'api-admin-password-1', role: 'admin' },
  })

  const { token } = await payload.login({
    collection: 'users',
    data: { email: 'api-admin@test.local', password: 'api-admin-password-1' },
  })
  // One photo per exhibition: the media lock does not allow a photo in public and locked ones
  const exhibition = async (slug: string, data: Record<string, unknown>) => {
    const photo: AnyDoc = await payload.create({
      collection: 'media',
      data: { alt: 'Photo of ' + slug, rightsConfirmed: true },
      file: file(),
      ...as(admin),
    })

    return payload.create({
      collection: 'exhibitions',
      data: { slug, title: slug, gallery: [{ file: photo.id, name: 'Photo' }], ...data },
      ...as(admin),
    })
  }

  await exhibition('api-public', { release: 'scheduled', date: '2001-01-01', visibility: 'public' })
  await exhibition('api-locked', { release: 'scheduled', date: '2001-01-02', visibility: 'locked' })
  await exhibition('api-link', { release: 'scheduled', date: '2001-01-03', visibility: 'link' })
  await exhibition('api-planning', { release: 'planning', visibility: 'public' })
  await payload.create({
    collection: 'events',
    data: {
      title: 'API planned',
      slug: 'api-planned',
      kind: 'party',
      status: 'planning',
      date: '2099-01-01',
    },
  })

  const request = (path: string, login = false) =>
    new Request('http://localhost:3000' + path, {
      headers: login ? { Authorization: `JWT ${token}` } : {},
    })
  const one = async (slug: string, query = '', login = false) => {
    const response = await oneRoute(request(`/api/public/exhibitions/${slug}${query}`, login), {
      params: Promise.resolve({ slug }),
    })

    return { status: response.status, body: (await response.json()) as AnyDoc, response }
  }
  const list = async (query = '', login = false) =>
    ((await (await listRoute(request('/api/public/exhibitions' + query, login))).json()) as AnyDoc)
      .exhibitions as AnyDoc[]
  const events = async (query = '', login = false) =>
    ((await (await eventsRoute(request('/api/public/events' + query, login))).json()) as AnyDoc)
      .events as AnyDoc[]

  const open = await one('api-public')

  check(
    'a public exhibition comes with its gallery and cover',
    open.status === 200 && open.body.exhibition.gallery.length === 1 && open.body.exhibition.cover,
  )
  check(
    'the answer is checked again on every load',
    open.response.headers.get('cache-control') === 'no-cache',
  )

  const locked = await one('api-locked')

  check(
    'a locked exhibition comes without gallery and cover',
    locked.status === 200 &&
      locked.body.exhibition.gallery.length === 0 &&
      locked.body.exhibition.cover === null,
  )
  check(
    'a "link only" exhibition shows its content when asked for directly',
    (await one('api-link')).body.exhibition.gallery.length === 1,
  )

  const inList = (await list()).find((item) => item.id === 'api-link')

  check('… but not in the list', inList && inList.gallery.length === 0)
  check('a planned exhibition is not found', (await one('api-planning')).status === 404)
  check(
    'a planned exhibition is not in the list',
    !(await list()).some((item) => item.id === 'api-planning'),
  )
  check(
    'a login without ?preview is ignored (the admin sees the site like a visitor)',
    (await one('api-planning', '', true)).status === 404 &&
      (await one('api-locked', '', true)).body.exhibition.gallery.length === 0,
  )
  check(
    '?preview without a login shows nothing more',
    (await one('api-planning', '?preview')).status === 404,
  )

  const preview = await one('api-planning', '?preview', true)

  check(
    'the preview with a login shows a planned exhibition, never stored',
    preview.status === 200 && preview.response.headers.get('cache-control') === 'private, no-store',
  )
  check(
    'the preview with a login shows locked content',
    (await one('api-locked', '?preview', true)).body.exhibition.gallery.length === 1,
  )
  check(
    'only the fields of the page format leave the server',
    Object.keys(open.body.exhibition).sort().join() ===
      'artists,cover,date,description,gallery,id,location,locked,posters,release,theme,time,title,video,visibility',
    Object.keys(open.body.exhibition).sort().join(),
  )
  check(
    'a planned event is not in the events',
    !(await events('?from=2000-01-01')).some((event) => event.id === 'api-planned'),
  )
  check(
    '… but in the preview with a login',
    (await events('?from=2000-01-01&preview', true)).some((event) => event.id === 'api-planned'),
  )
  check(
    'an invalid id is refused',
    (await one('a/../b')).status === 400 && (await one('<x>')).status === 400,
  )
}
