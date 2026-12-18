// POST /shop/webhook: events from the payment service – Stripe: Dashboard → Developers → Webhooks →
// endpoint https://<domain>/shop/webhook, events checkout.session.*. Only events with a valid
// signature (STRIPE_WEBHOOK_SECRET) are processed, see src/services/shop/webhook.ts.
import { getPayloadClient } from '@/backend/payload-client'
import { paymentProvider } from '@/services/shop/payment/provider'
import { handlePaymentEvent } from '@/services/shop/webhook'

export const dynamic = 'force-dynamic'

const MAX_EVENT_BYTES = 512 * 1024

function text(message: string, status: number): Response {
  return new Response(message, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: Request) {
  const provider = paymentProvider()
  const signature = request.headers.get(provider.signatureHeader)

  if (!provider.isConfigured()) {
    return text('Shop not configured', 503)
  }

  if (!signature) {
    return text('Missing signature', 400)
  }

  // The signature covers the raw body: read it as text, never parse it first
  const body = await request.text()

  if (body.length > MAX_EVENT_BYTES) {
    return text('Too large', 413)
  }

  let event

  try {
    event = await provider.readEvent(body, signature)
  } catch {
    return text('Invalid signature', 400)
  }

  if (!event) {
    return text('ok', 200)
  }

  const payload = await getPayloadClient()

  try {
    await handlePaymentEvent(payload, event)
  } catch (error) {
    // 500 → the service repeats the event later
    payload.logger.error({ err: error, msg: `${event.provider} webhook ${event.name} failed` })
    return text('Error', 500)
  }

  return text('ok', 200)
}
