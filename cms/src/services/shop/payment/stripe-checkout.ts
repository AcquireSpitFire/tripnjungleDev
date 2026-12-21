// The parameters of a Stripe Checkout session (hosted payment page) for an order: its lines,
// shipping for the one country the cost was calculated for, the legal note on the "Pay" button,
// and where Stripe sends the buyer afterwards. Pure: everything comes in, nothing is sent.
import type Stripe from 'stripe'

import { CURRENCY, toCents } from '../../../domain/shop/pricing'
import type { Quote } from '../../../domain/shop/quote'
import { SITE_NAME } from '../../../shared/site-identity'

export type CheckoutSessionInput = {
  orderId: number
  orderNumber: string
  quote: Quote
  country: string
  // Name of the seller in the note on the "Pay" button
  seller: string
  // Origin of the site ("https://…")
  base: string
  // Where "back" leads (the cart, which then gives the held copies back)
  cancelUrl: string
  // When the payment page closes (seconds since 1970)
  expiresAt: number
}

export function checkoutSessionParams(
  input: CheckoutSessionInput,
): Stripe.Checkout.SessionCreateParams {
  const { orderId, orderNumber, quote, country, seller, base } = input

  return {
    mode: 'payment',
    client_reference_id: String(orderId),
    metadata: { orderId: String(orderId), orderNumber },
    payment_intent_data: {
      metadata: { orderId: String(orderId), orderNumber },
      description: `${orderNumber} – ${SITE_NAME} prints`,
    },
    line_items: quote.lines.map((line) => ({
      quantity: line.quantity,
      price_data: {
        currency: CURRENCY,
        unit_amount: toCents(line.price ?? 0),
        product_data: {
          name: `${line.photoName} – ${line.label}`.slice(0, 250),
          description:
            [line.size, line.material, line.artistName ? 'by ' + line.artistName : '', line.details]
              .filter(Boolean)
              .join(' · ')
              .slice(0, 500) || undefined,
          // Stripe shows the image on its page; it must be reachable publicly over https
          images: line.thumbUrl.startsWith('https://') ? [line.thumbUrl] : undefined,
        },
      },
    })),
    // Only the country the shipping cost was calculated for
    shipping_address_collection: {
      allowed_countries: [country],
    },
    shipping_options: [
      {
        shipping_rate_data: {
          type: 'fixed_amount',
          display_name:
            `Shipping ${quote.countryName}${quote.deliveryTime ? ' (' + quote.deliveryTime + ')' : ''}`.slice(
              0,
              100,
            ),
          fixed_amount: { amount: toCents(quote.shipping ?? 0), currency: CURRENCY },
        },
      },
    ],
    billing_address_collection: 'required',
    locale: 'auto',
    submit_type: 'pay',
    expires_at: input.expiresAt,
    custom_text: {
      submit: {
        message:
          `By clicking “Pay” you place a binding order with ${seller} under our terms (${base}/terms). No refunds apart from the statutory right of withdrawal: ${base}/withdrawal. ${quote.vatNote}.${quote.customsNote ? ' ' + quote.customsNote : ''}`.slice(
            0,
            1200,
          ),
      },
    },
    success_url: `${base}/order/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: input.cancelUrl,
  }
}
