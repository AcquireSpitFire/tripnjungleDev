// Shared by the routes of /api/public/… (the data of the pages in page format, src/web/public-api.ts)
import type { Payload } from 'payload'

import { getRole } from '../../../backend/access/roles'
import type { User } from '../../../payload-types'

// The account of the admin preview: only with ?preview in the address, and only for an account
// that is logged in. Without ?preview the login is ignored, so a logged-in admin sees the site
// exactly like a visitor (public/js/data.js sends the login only in the preview).
export async function previewUser(request: Request, payload: Payload): Promise<User | null> {
  if (!new URL(request.url).searchParams.has('preview')) {
    return null
  }

  const { user } = await payload.auth({ headers: request.headers })

  return getRole(user) ? (user as User) : null
}

// JSON for the pages: checked again on every load (a published change shows at once); the
// preview's answer depends on the login and is never stored
export function answer(data: unknown, preview: User | null, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': preview ? 'private, no-store' : 'no-cache',
    },
  })
}
