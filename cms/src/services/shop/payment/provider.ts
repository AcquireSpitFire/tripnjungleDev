// The payment service of the shop, as the rest of the shop sees it: open a hosted payment page for
// an order, close it again, and read the events the service sends to /shop/webhook. The shop code
// (checkout.ts, hold.ts, webhook.ts) only uses this; everything Stripe-specific is in ./stripe.ts.
// Another payment service would be another PaymentProvider – the order rules stay as they are.
import type { CheckoutSessionInput } from './stripe-checkout'
import { stripeProvider } from './stripe'

export type PaymentAddress = {
  name: string
  line1: string
  line2: string
  postalCode: string
  city: string
  state: string
  country: string
}

// What happened to a checkout, in the words of the shop
export type PaymentEvent = {
  //   paid            → the order is paid (also a delayed method that succeeded)
  //   awaitingPayment → the buyer finished, the money comes later (SEPA …)
  //   failed          → the delayed payment failed
  //   expired         → the payment page closed without payment
  kind: 'paid' | 'awaitingPayment' | 'failed' | 'expired'
  // Name of the service and of its event, for notes and the log
  provider: string
  name: string
  sessionId: string
  // The order the checkout was opened for, as the service sent it back (may be missing)
  orderId: number | null
  // Amount paid in cents, if the service says
  amountTotal: number | null
  customer: {
    name: string
    email: string
    phone: string
    shippingAddress: PaymentAddress
    billingAddress: PaymentAddress
  }
  // The payment itself at the service (for refunds in its dashboard)
  paymentId: string
}

export type ConfigurationCheck = { label: string; ok: boolean; hint: string }

export type PaymentProvider = {
  name: string
  // Server variables set (the shop stays closed without them)
  isConfigured(): boolean
  // The same as a checklist for Site settings → Shop
  configurationChecks(): ConfigurationCheck[]
  // A payment page for the order; a retry for the same order never opens a second one
  openCheckout(input: CheckoutSessionInput): Promise<{ sessionId: string; url: string }>
  // Closes a payment page so it can no longer be paid; false if it could not be closed (paid
  // meanwhile, service unreachable)
  closeCheckout(sessionId: string): Promise<boolean>
  // The request header with the signature of a webhook call
  signatureHeader: string
  // A signed webhook call → its event (null = an event the shop does not need); throws if the
  // signature is not valid
  readEvent(body: string, signature: string): Promise<PaymentEvent | null>
}

export function paymentProvider(): PaymentProvider {
  return stripeProvider
}
