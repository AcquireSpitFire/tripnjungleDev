// The exhibitions as an anonymous visitor sees them – the only way the pages load exhibitions, so
// a page can never show what a visitor may not see (docs/CONTRIBUTING.md → Security checklist).
import type { Payload, Where } from 'payload'

import type { Exhibition, User } from '../payload-types'
import { SLUG_CONTEXT_KEY } from '../domain/visibility'

// Load exhibitions the way an anonymous visitor sees them.
// A lookup by slug passes it on as context: "locked with link" exhibitions only show their
// content when asked for directly (see requestedSlug in src/domain/visibility.ts).
// previewUser: only the admin preview (/api/public/…?preview with the login) passes the account;
// it then sees what it may see in the admin, also "planning" and locked content.
export async function findPublicExhibitions(
  payload: Payload,
  where?: Where,
  { previewUser = null }: { previewUser?: User | null } = {},
) {
  const slug = (where?.slug as { equals?: unknown } | undefined)?.equals

  const result = await payload.find({
    collection: 'exhibitions',
    where,
    context: typeof slug === 'string' ? { [SLUG_CONTEXT_KEY]: slug } : undefined,
    depth: 1,
    limit: 100,
    sort: 'date',
    user: previewUser,
    overrideAccess: false,
  })

  return result.docs
}

// All of them, page by page (the public API returns at most 100 at a time), e.g. for the sitemap
export async function findAllPublicExhibitions(payload: Payload): Promise<Exhibition[]> {
  const all: Exhibition[] = []

  for (let page = 1; ; page += 1) {
    const result = await payload.find({
      collection: 'exhibitions',
      depth: 1,
      limit: 100,
      page,
      sort: 'date',
      overrideAccess: false,
    })

    all.push(...result.docs)

    if (!result.hasNextPage) {
      return all
    }
  }
}
