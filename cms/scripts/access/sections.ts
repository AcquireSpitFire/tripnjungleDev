// Access checks – Sections (run by scripts/check-access.ts): menu, sitemap and pages follow
// Site settings → Sections (src/domain/sections.ts); teaser images are public only while shown
import type { AnyDoc, Context } from './context'

export async function checkSections(t: Context): Promise<void> {
  const { payload, check, fails, file, as } = t
  const { admin, manager, reload } = t.f

  console.log('Sections')

  const text = async (response: Response | Promise<Response>) => (await response).text()
  const setSections = (sections: AnyDoc[]) =>
    payload.updateGlobal({ slug: 'site', data: { sections }, ...as(admin) })

  const { GET: home } = await import('../../src/app/route')
  const { GET: events } = await import('../../src/app/events/route')
  const { GET: about } = await import('../../src/app/about/route')
  const { GET: sitemap } = await import('../../src/app/sitemap.xml/route')
  const { GET: exhibitionPage } = await import('../../src/app/exhibition/[slug]/route')

  // Nothing set: Exhibitions, Events and About
  await setSections([])

  const defaultMenu = await text(home())

  check(
    'without settings the menu shows Exhibitions, Events and About',
    ['href="/exhibitions"', 'href="/events"', 'href="/about"'].every((link) =>
      defaultMenu.includes(link),
    ),
  )

  const exhibitionHtml = await text(
    exhibitionPage(new Request('http://localhost:3000/exhibition/x'), {
      params: Promise.resolve({ slug: 'x' }),
    }),
  )

  check(
    'pages that render themselves carry the menu too',
    exhibitionHtml.includes('<nav id="menu"') && exhibitionHtml.includes('href="/events"'),
  )

  // Events switched off, About moved to the front
  await setSections([
    { section: 'about', shown: true },
    { section: 'events', shown: false },
  ])

  const menu = await text(home())

  check('a switched-off section is not in the menu', !menu.includes('href="/events"'))
  check(
    'the menu follows the order of Site settings',
    menu.indexOf('href="/about"') > 0 &&
      menu.indexOf('href="/about"') < menu.indexOf('href="/exhibitions"'),
  )
  check(
    'a switched-off section answers 404',
    (await events(new Request('http://localhost/events'), {})).status === 404,
  )
  check('a shown section answers', (await about()).status === 200)

  const sitemapXml = await text(sitemap())

  check(
    'the sitemap leaves a switched-off section out',
    !sitemapXml.includes('/events</loc>') && sitemapXml.includes('/about</loc>'),
  )

  await setSections([{ section: 'about', shown: false }])
  check('About can be switched off as well', (await about()).status === 404)

  await setSections([{ section: 'exhibitions', shown: false }])
  check('Exhibitions cannot be switched off', (await text(home())).includes('href="/exhibitions"'))

  await fails('a section cannot be listed twice', () =>
    setSections([{ section: 'events' }, { section: 'events' }]),
  )
  await fails('only admins change the sections', () =>
    payload.updateGlobal({
      slug: 'site',
      data: { sections: [{ section: 'events', shown: false }] },
      ...as(manager),
    }),
  )

  // Teaser image: public while its section is shown
  const teaser: AnyDoc = await payload.create({
    collection: 'media',
    data: { alt: 'Teaser', rightsConfirmed: true },
    file: file(),
    ...as(admin),
  })

  check('a new teaser upload starts locked', teaser.locked === true)

  await setSections([{ section: 'events', shown: true, teaserImage: teaser.id }])
  check('the teaser image of a shown section is public', (await reload(teaser.id)).locked === false)

  await setSections([{ section: 'events', shown: false, teaserImage: teaser.id }])
  check(
    'switching the section off locks its teaser image again',
    (await reload(teaser.id)).locked === true,
  )

  await setSections([{ section: 'events', shown: true, teaserImage: teaser.id }])
  await setSections([{ section: 'events', shown: true }])
  check('removing the teaser image locks it again', (await reload(teaser.id)).locked === true)

  // Back to the defaults for the areas after this one
  await setSections([])
}
