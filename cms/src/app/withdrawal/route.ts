// "/withdrawal": instructions on withdrawal, model form and the withdrawal function
// (Admin → Site settings → Shop, src/services/shop/legal.ts).
//
//   GET   the page; public/js/pages/withdrawal-form.js sends the form as JSON (POST /shop/withdrawal)
//   POST  the same form without JavaScript (an ordinary form post): the page again, with the
//         result above the form (src/services/shop/withdrawal.ts). Only from our own pages (Origin),
//         rate limited in src/proxy.ts.
import { getPayloadClient } from '@/backend/payload-client'
import { isSameOrigin } from '@/shared/http'
import { html, type SafeHtml } from '@/shared/html'
import { legalTextToHtml, withdrawalText } from '@/services/shop/legal'
import { recordWithdrawal } from '@/services/shop/withdrawal'
import { SITE_NAME } from '@/shared/site-identity'
import { formatLongDate } from '@/web/text-html'
import { renderStaticPage } from '@/web/static-page'

export const dynamic = 'force-dynamic'

function withdrawalPage(resultHtml: SafeHtml | null = null, cache?: string) {
  return renderStaticPage({
    template: 'withdrawal.html',
    path: '/withdrawal',
    twitterCard: 'summary',
    title: `Right of withdrawal – ${SITE_NAME}`,
    description: `Instructions on withdrawal, model withdrawal form and withdrawal function for orders at ${SITE_NAME}.`,
    ...(cache ? { cache } : {}),
    values: (site) => ({
      updated: formatLongDate(site.updatedAt),
      withdrawalHtml: legalTextToHtml(withdrawalText(site)),
      withdrawalResult: resultHtml,
    }),
  })
}

export async function GET() {
  return withdrawalPage()
}

export async function POST(request: Request) {
  if (!isSameOrigin(request)) {
    return new Response('Forbidden', { status: 403 })
  }

  let input: Record<string, unknown> = {}

  try {
    input = Object.fromEntries((await request.formData()).entries())
  } catch {
    // not a form: the check below asks for the fields
  }

  const result = await recordWithdrawal(await getPayloadClient(), input)
  const answer = result.ok
    ? html`<p class="shop_form_done" role="status">Your withdrawal from order ${String(
        input.orderNumber || '',
      )
        .trim()
        .toUpperCase()} was received on ${new Date(result.received).toLocaleString('en-GB', {
        timeZone: 'Europe/Vienna',
      })}. ${
        result.note ||
        'You will receive an acknowledgement by e-mail. Please send the goods back within 14 days.'
      }</p>`
    : html`<p class="form_message" role="alert">${result.error}</p>`

  // The answer belongs to this one visitor: never cached
  return withdrawalPage(answer, 'private, no-store')
}
