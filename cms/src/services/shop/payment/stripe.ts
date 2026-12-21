// Stripe as the PaymentProvider of the shop (./provider.ts): Checkout sessions (hosted payment
// page, ./stripe-checkout.ts) and the checkout.session.* webhook events.
import Stripe from 'stripe'

import type { PaymentAddress, PaymentEvent, PaymentProvider } from './provider'
import { checkoutSessionParams } from './stripe-checkout'

let stripeClient: Stripe | null = null

function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY

  if (!key) {
    throw new Error('STRIPE_SECRET_KEY is not set')
  }

  stripeClient ??= new Stripe(key, { maxNetworkRetries: 2, timeout: 20_000 })

  return stripeClient
}

type Session = Stripe.Checkout.Session

function address(
  source: Stripe.Address | null | undefined,
  name: string | null | undefined,
): PaymentAddress {
  return {
    name: name || '',
    line1: source?.line1 || '',
    line2: source?.line2 || '',
    postalCode: source?.postal_code || '',
    city: source?.city || '',
    state: source?.state || '',
    country: source?.country || '',
  }
}

// What each checkout.session.* event means for the order; other events are not needed
const EVENT_KINDS: Record<string, (session: Session) => PaymentEvent['kind']> = {
  'checkout.session.completed': (session) =>
    session.payment_status === 'paid' || session.payment_status === 'no_payment_required'
      ? 'paid'
      : 'awaitingPayment',
  'checkout.session.async_payment_succeeded': () => 'paid',
  'checkout.session.async_payment_failed': () => 'failed',
  'checkout.session.expired': () => 'expired',
}

export function toPaymentEvent(event: Stripe.Event): PaymentEvent | null {
  const kindOf = EVENT_KINDS[event.type]

  if (!kindOf) {
    return null
  }

  const session = event.data.object as Session
  const customer = session.customer_details
  const shipping = session.collected_information?.shipping_details
  const orderId = Number(session.metadata?.orderId || session.client_reference_id)

  return {
    kind: kindOf(session),
    provider: 'Stripe',
    name: event.type,
    sessionId: session.id,
    orderId: Number.isInteger(orderId) && orderId > 0 ? orderId : null,
    amountTotal: typeof session.amount_total === 'number' ? session.amount_total : null,
    customer: {
      name: shipping?.name || customer?.name || '',
      email: customer?.email || '',
      phone: customer?.phone || '',
      shippingAddress: address(shipping?.address, shipping?.name || customer?.name),
      billingAddress: address(customer?.address, customer?.name),
    },
    paymentId:
      typeof session.payment_intent === 'string'
        ? session.payment_intent
        : session.payment_intent?.id || '',
  }
}

export const stripeProvider: PaymentProvider = {
  name: 'Stripe',
  signatureHeader: 'stripe-signature',

  isConfigured: () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET),

  configurationChecks: () => [
    {
      label: 'Stripe secret key (STRIPE_SECRET_KEY)',
      ok: Boolean(process.env.STRIPE_SECRET_KEY),
      hint: 'Server variable (Railway → Variables, locally cms/.env), then restart. See docs/OPERATIONS.md → Shop.',
    },
    {
      label: 'Stripe webhook secret (STRIPE_WEBHOOK_SECRET)',
      ok: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      hint: 'From Stripe → Developers → Webhooks (locally: “stripe listen”), then restart.',
    },
  ],

  async openCheckout(input) {
    const session = await getStripe().checkout.sessions.create(checkoutSessionParams(input), {
      idempotencyKey: `checkout-order-${input.orderId}`,
    })

    if (!session.url) {
      throw new Error('Stripe returned no checkout URL')
    }

    return { sessionId: session.id, url: session.url }
  },

  async closeCheckout(sessionId) {
    try {
      await getStripe().checkout.sessions.expire(sessionId)

      return true
    } catch {
      // Already expired is fine; anything else (completed, Stripe unreachable) leaves the order
      const session = await getStripe()
        .checkout.sessions.retrieve(sessionId)
        .catch(() => null)

      return session?.status === 'expired'
    }
  },

  async readEvent(body, signature) {
    const secret = process.env.STRIPE_WEBHOOK_SECRET

    if (!secret) {
      throw new Error('STRIPE_WEBHOOK_SECRET is not set')
    }

    return toPaymentEvent(await getStripe().webhooks.constructEventAsync(body, signature, secret))
  },
}
