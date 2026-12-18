// Stripe: the Checkout session of an order (every parameter, so a change is a decision) and how
// its webhook events become payment events of the shop
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import type { Quote, QuoteLine } from '../../src/domain/shop/quote'
import type Stripe from 'stripe'

import { toPaymentEvent } from '../../src/services/shop/payment/stripe'
import { checkoutSessionParams } from '../../src/services/shop/payment/stripe-checkout'
import { SITE_NAME } from '../../src/shared/site-identity'

const line = (fields: Partial<QuoteLine>) =>
  ({
    photoName: 'Dawn',
    label: 'A4',
    size: '21 × 29.7 cm',
    material: 'Fine art paper',
    artistName: 'Ana',
    details: '',
    thumbUrl: 'https://example.com/dawn-thumb.webp',
    price: 120,
    quantity: 2,
    ...fields,
  }) as QuoteLine

const quote = {
  lines: [
    line({}),
    line({
      photoName: 'Dusk',
      artistName: '',
      thumbUrl: 'http://local/x.webp',
      price: 80.5,
      quantity: 1,
    }),
  ],
  countryName: 'Austria',
  deliveryTime: '3–5 days',
  shipping: 9.9,
  vatNote: 'Prices include 20% VAT',
  customsNote: '',
} as unknown as Quote

describe('checkoutSessionParams', () => {
  const params = checkoutSessionParams({
    orderId: 7,
    orderNumber: 'TJ-2026-00007',
    quote,
    country: 'AT',
    seller: 'Tripnjungle e.U.',
    base: 'https://tripnjungle.example',
    cancelUrl: 'https://tripnjungle.example/cart?released=7.abc',
    expiresAt: 1_900_000_000,
  })

  it('names the order in metadata and on the payment', () => {
    assert.equal(params.client_reference_id, '7')
    assert.deepEqual(params.metadata, { orderId: '7', orderNumber: 'TJ-2026-00007' })
    assert.deepEqual(params.payment_intent_data, {
      metadata: { orderId: '7', orderNumber: 'TJ-2026-00007' },
      description: `TJ-2026-00007 – ${SITE_NAME} prints`,
    })
  })

  it('lists every line in cents, with an image only over https', () => {
    assert.deepEqual(params.line_items, [
      {
        quantity: 2,
        price_data: {
          currency: 'eur',
          unit_amount: 12000,
          product_data: {
            name: 'Dawn – A4',
            description: '21 × 29.7 cm · Fine art paper · by Ana',
            images: ['https://example.com/dawn-thumb.webp'],
          },
        },
      },
      {
        quantity: 1,
        price_data: {
          currency: 'eur',
          unit_amount: 8050,
          product_data: {
            name: 'Dusk – A4',
            description: '21 × 29.7 cm · Fine art paper',
            images: undefined,
          },
        },
      },
    ])
  })

  it('ships only to the quoted country at the quoted cost', () => {
    assert.deepEqual(params.shipping_address_collection, { allowed_countries: ['AT'] })
    assert.deepEqual(params.shipping_options, [
      {
        shipping_rate_data: {
          type: 'fixed_amount',
          display_name: 'Shipping Austria (3–5 days)',
          fixed_amount: { amount: 990, currency: 'eur' },
        },
      },
    ])
  })

  it('shows the legal note and leads back to the shop', () => {
    assert.equal(
      (params.custom_text?.submit as { message: string }).message,
      'By clicking “Pay” you place a binding order with Tripnjungle e.U. under our terms (https://tripnjungle.example/terms). No refunds apart from the statutory right of withdrawal: https://tripnjungle.example/withdrawal. Prices include 20% VAT.',
    )
    assert.equal(
      params.success_url,
      'https://tripnjungle.example/order/thanks?session_id={CHECKOUT_SESSION_ID}',
    )
    assert.equal(params.cancel_url, 'https://tripnjungle.example/cart?released=7.abc')
    assert.equal(params.expires_at, 1_900_000_000)
    assert.equal(params.mode, 'payment')
    assert.equal(params.billing_address_collection, 'required')
  })
})

describe('toPaymentEvent', () => {
  const event = (type: string, session: Record<string, unknown>) =>
    ({ type, data: { object: { id: 'cs_1', ...session } } }) as unknown as Stripe.Event

  it('tells paid, delayed, failed and expired checkouts apart', () => {
    const kind = (type: string, session: Record<string, unknown> = {}) =>
      toPaymentEvent(event(type, session))?.kind

    assert.equal(kind('checkout.session.completed', { payment_status: 'paid' }), 'paid')
    assert.equal(
      kind('checkout.session.completed', { payment_status: 'no_payment_required' }),
      'paid',
    )
    assert.equal(
      kind('checkout.session.completed', { payment_status: 'unpaid' }),
      'awaitingPayment',
    )
    assert.equal(kind('checkout.session.async_payment_succeeded'), 'paid')
    assert.equal(kind('checkout.session.async_payment_failed'), 'failed')
    assert.equal(kind('checkout.session.expired'), 'expired')
    assert.equal(kind('payment_intent.created'), undefined)
  })

  it('takes the order, amount and buyer from the session', () => {
    const paid = toPaymentEvent(
      event('checkout.session.completed', {
        payment_status: 'paid',
        metadata: { orderId: '12' },
        amount_total: 25990,
        payment_intent: { id: 'pi_1' },
        customer_details: {
          name: 'Bill',
          email: 'b@example.com',
          phone: '',
          address: { line1: 'Billing 1', city: 'Graz', country: 'AT' },
        },
        collected_information: {
          shipping_details: {
            name: 'Ship',
            address: { line1: 'Street 2', postal_code: '1010', country: 'AT' },
          },
        },
      }),
    )

    assert.equal(paid?.orderId, 12)
    assert.equal(paid?.amountTotal, 25990)
    assert.equal(paid?.paymentId, 'pi_1')
    assert.equal(paid?.customer.name, 'Ship')
    assert.deepEqual(paid?.customer.shippingAddress, {
      name: 'Ship',
      line1: 'Street 2',
      line2: '',
      postalCode: '1010',
      city: '',
      state: '',
      country: 'AT',
    })
    assert.equal(paid?.customer.billingAddress.name, 'Bill')
    assert.equal(
      toPaymentEvent(event('checkout.session.expired', { client_reference_id: 'x' }))?.orderId,
      null,
    )
  })
})
