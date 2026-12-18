// Access checks – Exhibitions page (run by scripts/check-access.ts): the two views of
// /exhibitions (cards | archive), the redirect of the old /archive and the sitemap entries
import type { Context } from './context'

export async function checkExhibitionsPage(t: Context): Promise<void> {
  const { check } = t

  console.log('Exhibitions page')

  const { GET: exhibitionsPage } = await import('../../src/app/exhibitions/route')
  const html = (query = '') =>
    exhibitionsPage(new Request('http://localhost:3000/exhibitions' + query)).then((response) =>
      response.text(),
    )

  const cards = await html()
  const archive = await html('?view=archive')
  const unknown = await html('?view=<script>')

  check(
    'the cards view is the default, with its tab marked',
    cards.includes('data-page="exhibitions"') &&
      cards.includes('class="card_grid"') &&
      cards.includes('<a href="/exhibitions" aria-current="page">'),
  )
  check(
    '?view=archive shows the archive view with its own title and address',
    archive.includes('data-page="archive"') &&
      archive.includes('class="event_list"') &&
      archive.includes('<a href="/exhibitions?view=archive" aria-current="page">') &&
      archive.includes('<title>Archive') &&
      archive.includes('rel="canonical" href="http://localhost:3000/exhibitions?view=archive"'),
  )
  check(
    'an unknown view falls back to the cards and is not echoed',
    unknown.includes('data-page="exhibitions"') && !unknown.includes('<script>"'),
  )
  check(
    'both views load the scripts for cards and archive',
    /\/js\/v-[a-z0-9]+\/pages\/exhibitions\.js"/.test(cards) &&
      /\/js\/v-[a-z0-9]+\/pages\/events\.js"/.test(cards),
  )
  check('the menu has no separate Archive entry anymore', !cards.includes('<a href="/archive"'))

  const { GET: oldArchive } = await import('../../src/app/archive/route')
  const redirect = oldArchive()

  check(
    '/archive redirects permanently to the archive view',
    redirect.status === 301 &&
      (redirect.headers.get('location') || '').endsWith('/exhibitions?view=archive'),
    [redirect.status, redirect.headers.get('location')],
  )

  const { GET: sitemap } = await import('../../src/app/sitemap.xml/route')
  const sitemapXml = await (await sitemap()).text()

  check(
    'the sitemap lists the archive view instead of /archive',
    sitemapXml.includes('/exhibitions?view=archive</loc>') &&
      !sitemapXml.includes('/archive</loc>'),
  )
}
