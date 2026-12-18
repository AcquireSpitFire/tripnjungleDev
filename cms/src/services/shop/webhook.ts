// Payment events → order status. The route (src/app/shop/webhook/route.ts) has the payment service
// (src/services/shop/payment/provider.ts) check the signature and translate the event first; only
// signed events get here, one handler per kind:
//
//   paid            → "paid" + e-mails (also a delayed method that succeeded)
//   awaitingPayment → "awaitingPayment" + acknowledgement (delayed method: SEPA …)
//   failed          → "cancelled" (copies free again)
//   expired         → "cancelled" if it was still "pending"
//
// The service repeats events until it gets a 2xx and may deliver them twice or out of order:
// every step checks the current status first, and the e-mails go out once ("confirmationSent").
import type { Payload } from 'payload'

import type { Order } from '../../payload-types'
import { formatOrderNumber } from '../../domain/shop/quote'
import { sendOrderConfirmation, sendOrderNotification, sendOrderReceived } from './emails'
import { withNote } from './order-note'
import { toCents } from '../../domain/shop/pricing'
import type { PaymentEvent } from './payment/provider'

async function findOrder(payload: Payload, event: PaymentEvent): Promise<Order | null> {
  const bySession = await payload.find({
    collection: 'orders',
    where: { stripeSessionId: { equals: event.sessionId } },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })

  if (bySession.docs[0]) {
    return bySession.docs[0]
  }

  // The session id is stored right after creating the session; if that write failed,
  // the order id sent back by the service still finds it
  if (event.orderId === null) {
    return null
  }

  return payload
    .findByID({ collection: 'orders', id: event.orderId, depth: 0, overrideAccess: true })
    .catch(() => null)
}

// The buyer as the payment service collected them (stored in the stripe* fields of the order)
function customerData(event: PaymentEvent) {
  return {
    customerName: event.customer.name,
    customerEmail: event.customer.email,
    customerPhone: event.customer.phone,
    shippingAddress: event.customer.shippingAddress,
    billingAddress: event.customer.billingAddress,
    stripeSessionId: event.sessionId,
    stripePaymentIntent: event.paymentId,
  }
}

async function update(payload: Payload, order: Order, data: Partial<Order>): Promise<Order> {
  return payload.update({ collection: 'orders', id: order.id, overrideAccess: true, data })
}

async function sendMails(payload: Payload, order: Order): Promise<void> {
  // Marked first: if Stripe repeats the event while the mail server is slow, nobody gets the
  // e-mails twice. A failed confirmation is noted for the shop to send by hand.
  await update(payload, order, { confirmationSent: true })

  try {
    await sendOrderConfirmation(payload, order)
  } catch (error) {
    payload.logger.error({ err: error, msg: `Order confirmation for ${order.orderNumber} failed` })
    await update(payload, order, {
      confirmationSent: false,
      internalNote: withNote(
        order,
        'The order confirmation e-mail could not be sent – send it by hand.',
      ),
    })
  }

  await sendOrderNotification(payload, order).catch((error) =>
    payload.logger.error({ err: error, msg: `Shop notification for ${order.orderNumber} failed` }),
  )
}

async function markPaid(payload: Payload, order: Order, event: PaymentEvent): Promise<void> {
  if (order.status === 'paid' || order.status === 'shipped' || order.status === 'refunded') {
    if (!order.confirmationSent) {
      await sendMails(payload, order)
    }

    return
  }

  const warnings: string[] = []

  if (order.status === 'cancelled') {
    warnings.push(
      'Payment arrived for an order that was already cancelled/expired – check the copies left before shipping.',
    )
  } else if (
    order.status === 'pending' &&
    order.expiresAt &&
    new Date(order.expiresAt).getTime() < Date.now()
  ) {
    // The copies were no longer held: somebody else may have bought the last one meanwhile
    warnings.push(
      'Paid after the copies were no longer held – check the copies left before shipping.',
    )
  }

  if (event.amountTotal !== null && event.amountTotal !== toCents(order.total ?? 0)) {
    warnings.push(
      `Amount paid (${event.amountTotal / 100} EUR) differs from the order total (${order.total} EUR).`,
    )
  }

  const paid = await update(payload, order, {
    ...customerData(event),
    orderNumber: order.orderNumber || formatOrderNumber(order.id, order.createdAt),
    status: 'paid',
    paidAt: new Date().toISOString(),
    ...(warnings.length ? { internalNote: withNote(order, warnings.join(' ')) } : {}),
  })

  await sendMails(payload, paid)
}

type Handler = (payload: Payload, order: Order, event: PaymentEvent) => Promise<void>

const HANDLERS: Record<PaymentEvent['kind'], Handler> = {
  paid: markPaid,

  // Delayed payment method: the copies stay held until the service reports the outcome; the
  // buyer gets an acknowledgement of the order right away (only once: the status changes)
  awaitingPayment: async (payload, order, event) => {
    if (order.status !== 'pending' && order.status !== 'cancelled') {
      return
    }

    const received = await update(payload, order, {
      ...customerData(event),
      orderNumber: order.orderNumber || formatOrderNumber(order.id, order.createdAt),
      status: 'awaitingPayment',
    })

    await sendOrderReceived(payload, received).catch((error) =>
      payload.logger.error({
        err: error,
        msg: `Acknowledgement for ${order.orderNumber} failed`,
      }),
    )
  },

  failed: async (payload, order, event) => {
    if (order.status === 'awaitingPayment' || order.status === 'pending') {
      await update(payload, order, {
        status: 'cancelled',
        internalNote: withNote(order, `Payment failed (${event.provider}).`),
      })
    }
  },

  expired: async (payload, order) => {
    if (order.status === 'pending') {
      await update(payload, order, {
        status: 'cancelled',
        internalNote: withNote(order, 'Checkout expired without payment.'),
      })
    }
  },
}

export async function handlePaymentEvent(payload: Payload, event: PaymentEvent): Promise<void> {
  const order = await findOrder(payload, event)

  if (!order) {
    payload.logger.warn(
      `${event.provider} event ${event.name} for an unknown session ${event.sessionId}`,
    )
    return
  }

  await HANDLERS[event.kind](payload, order, event)
}
