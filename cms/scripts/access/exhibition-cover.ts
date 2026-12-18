// Access checks – Exhibition cover (run by scripts/check-access.ts): the cover is a ticked gallery
// item (one at most, none = the first), it is used for the preview image, and the old separate
// cover field can neither be read nor written anymore
import type { AnyDoc, Context } from './context'

export async function checkExhibitionCover(t: Context): Promise<void> {
  const { payload, check, fails, file, as } = t
  const { admin } = t.f

  console.log('Exhibition cover')

  const upload = (alt: string) =>
    payload.create({
      collection: 'media',
      data: { alt, rightsConfirmed: true },
      file: file(),
      ...as(admin),
    }) as Promise<AnyDoc>

  const first = await upload('First photo')
  const second = await upload('Second photo')

  await fails('only one gallery item can be the cover', () =>
    payload.create({
      collection: 'exhibitions',
      data: {
        slug: 'cover-two',
        title: 'Two covers',
        gallery: [
          { file: first.id, cover: true },
          { file: second.id, cover: true },
        ],
      },
      ...as(admin),
    }),
  )

  const exhibition: AnyDoc = await payload.create({
    collection: 'exhibitions',
    data: {
      slug: 'cover-ticked',
      title: 'Ticked cover',
      visibility: 'public',
      gallery: [{ file: first.id }, { file: second.id, cover: true }],
      frontPage: first.id,
    } as AnyDoc,
    ...as(admin),
  })

  const { coverMedia } = await import('../../src/domain/cover')
  const stored: AnyDoc = await payload.findByID({
    collection: 'exhibitions',
    id: exhibition.id,
    depth: 1,
    overrideAccess: true,
  })

  check('the ticked item is the cover', coverMedia(stored)?.id === second.id)
  check(
    'without a ticked item the first one is the cover',
    coverMedia({ gallery: stored.gallery.map((row: AnyDoc) => ({ ...row, cover: false })) })?.id ===
      first.id,
  )
  check('the old cover field cannot be written anymore', !stored.frontPage)

  const { GET: exhibitionPage } = await import('../../src/app/exhibition/[slug]/route')
  const html = await (
    await exhibitionPage(new Request('http://localhost:3000/exhibition/cover-ticked'), {
      params: Promise.resolve({ slug: 'cover-ticked' }),
    })
  ).text()
  const ogImage = /<meta property="og:image" content="([^"]*)"/.exec(html)?.[1] || ''

  check(
    'without a poster the preview image is the cover',
    ogImage.includes(String(second.filename).replace(/\.[^.]+$/, '')),
    ogImage,
  )

  const visitorView: AnyDoc = await payload.findByID({
    collection: 'exhibitions',
    id: exhibition.id,
    overrideAccess: false,
  })

  check(
    'visitors see the cover tick in the gallery, not the old field',
    visitorView.gallery?.[1]?.cover === true && !('frontPage' in visitorView),
  )

  await payload.delete({ collection: 'exhibitions', id: exhibition.id, overrideAccess: true })
}
