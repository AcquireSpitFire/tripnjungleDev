// The shop's e-mails for the rest of the code: each function loads the shop settings, builds the
// message (./mail/messages.ts) and sends it (./mail/mailer.ts). Nothing is sent when the
// recipient is missing (no buyer address, no shop address).
import type { Payload } from 'payload'

import { serverUrl } from '../../shared/site-identity'
import { sendMail } from './mail/mailer'
import {
  orderConfirmationMail,
  orderNotificationMail,
  orderReceivedMail,
  priceRequestMail,
  shippedMail,
  withdrawalMails,
  type OrderMailDoc,
  type PriceRequestMail,
  type WithdrawalMail,
} from './mail/messages'
import { getShopSettings } from './settings'

export type { OrderMailDoc, OrderMailItem } from './mail/messages'

export async function sendOrderConfirmation(payload: Payload, order: OrderMailDoc): Promise<void> {
  if (order.customerEmail) {
    const base = serverUrl()

    await sendMail(
      payload,
      orderConfirmationMail(order, await getShopSettings(payload), base),
      base,
    )
  }
}

export async function sendOrderReceived(payload: Payload, order: OrderMailDoc): Promise<void> {
  if (order.customerEmail) {
    await sendMail(payload, orderReceivedMail(order, await getShopSettings(payload)), serverUrl())
  }
}

export async function sendOrderNotification(payload: Payload, order: OrderMailDoc): Promise<void> {
  const base = serverUrl()

  await sendMail(payload, orderNotificationMail(order, await getShopSettings(payload), base), base)
}

export async function sendShippedEmail(payload: Payload, order: OrderMailDoc): Promise<void> {
  if (order.customerEmail) {
    await sendMail(payload, shippedMail(order, await getShopSettings(payload)), serverUrl())
  }
}

export async function sendPriceRequestEmail(
  payload: Payload,
  request: PriceRequestMail,
): Promise<void> {
  const base = serverUrl()

  await sendMail(payload, priceRequestMail(request, await getShopSettings(payload), base), base)
}

export async function sendWithdrawalEmails(
  payload: Payload,
  withdrawal: WithdrawalMail,
): Promise<void> {
  const base = serverUrl()

  for (const message of withdrawalMails(withdrawal, await getShopSettings(payload))) {
    await sendMail(payload, message, base)
  }
}
