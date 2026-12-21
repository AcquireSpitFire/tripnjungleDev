// "/exhibitions" – the exhibitions in two views (tabs):
//   /exhibitions               all public exhibitions as cards
//   /exhibitions?view=archive  the archive: past exhibitions with posters and details
// The lists themselves are rendered by public/js/pages/exhibitions.js and public/js/pages/events.js.
import { renderStaticPage } from '@/web/static-page'
import { SITE_NAME } from '@/shared/site-identity'

export const dynamic = 'force-dynamic'

const CURRENT = ' aria-current="page"'

export async function GET(request: Request) {
  const archive = new URL(request.url).searchParams.get('view') === 'archive'

  return renderStaticPage({
    template: 'exhibitions.html',
    path: archive ? '/exhibitions?view=archive' : '/exhibitions',
    section: 'exhibitions',
    title: archive ? `Archive – ${SITE_NAME}` : `Exhibitions – ${SITE_NAME}`,
    description: archive
      ? `Posters and dates of past ${SITE_NAME} exhibitions.`
      : `All photo and video exhibitions on ${SITE_NAME}: trips, nights out and everything in between.`,
    values: () => ({
      page: archive ? 'archive' : 'exhibitions',
      listClass: archive ? 'event_list' : 'card_grid',
      currentAll: archive ? '' : CURRENT,
      currentArchive: archive ? CURRENT : '',
    }),
  })
}
