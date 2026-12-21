// "/archive" – moved: the archive is a view of the exhibitions page since release 4.2.
// Permanent redirect, so old links, bookmarks and search results land on the new address.
import { serverUrl } from '@/shared/site-identity'

export const dynamic = 'force-dynamic'

export function GET() {
  return new Response(null, {
    status: 301,
    headers: {
      Location: serverUrl() + '/exhibitions?view=archive',
      'Cache-Control': 'public, max-age=86400',
    },
  })
}
