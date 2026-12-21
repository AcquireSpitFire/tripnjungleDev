// The shop's e-mails as messages: who gets which e-mail with which content. No Payload and no
// sending here (./mailer.ts sends, ../emails.ts loads what a message needs), so every e-mail can
// be checked with fixed values (tests/unit/emails.test.ts). Every value from an order or a visitor
// is escaped in the HTML part (./mailer.ts); the plain-text part carries the same content. The
// order confirmation contains the whole contract: items, prices, address, seller, terms and the
// instructions on withdrawal (durable medium, § 312f BGB / § 7 FAGG).
import { countryName } from '../../../domain/shop/countries'
import { formatMoney, type ShopSettings } from '../../../domain/shop/pricing'
import { SITE_NAME } from '../../../shared/site-identity'
import { operatorAddressLines } from '../../../shared/text'
import { legalTextToHtml, legalTextToPlain, termsText, withdrawalText } from '../legal'
import { htmlLines, type MailMessage } from './mailer'

type Address = {
  name?: string | null
  line1?: string | null
  line2?: string | null
  postalCode?: string | null
  city?: string | null
  state?: string | null
  country?: string | null
} | null

export type OrderMailItem = {
  photoName?: string | null
  artistName?: string | null
  exhibitionTitle?: string | null
  printLabel?: string | null
  size?: string | null
  material?: string | null
  details?: string | null
  quantity?: number | null
  unitPrice?: number | null
  lineTotal?: number | null
}

// The fields of an order the e-mails use (src/backend/collections/Orders.ts)
export type OrderMailDoc = {
  id: number | string
  orderNumber?: string | null
  customerName?: string | null
  customerEmail?: string | null
  items?: OrderMailItem[] | null
  subtotal?: number | null
  shippingCost?: number | null
  total?: number | null
  vatNote?: string | null
  vatAmount?: number | null
  deliveryTime?: string | null
  shippingAddress?: Address
  trackingNumber?: string | null
  trackingUrl?: string | null
}

export type PriceRequestMail = {
  id: number | string
  name: string
  email: string
  message: string
  photoName: string
  printLabel: string
  exhibitionTitle: string
  photoUrl: string
}

export type WithdrawalMail = {
  orderNumber: string
  name: string
  customerEmail: string
  statement: string
  receivedAt: Date
}

// ---------- Building blocks ----------

function addressLines(address: Address | undefined): string[] {
  if (!address) {
    return []
  }

  return [
    address.name,
    address.line1,
    address.line2,
    [address.postalCode, address.city].filter(Boolean).join(' '),
    address.state,
    countryName(address.country),
  ]
    .map((line) => (line || '').trim())
    .filter(Boolean)
}

function itemLines(item: OrderMailItem): string[] {
  return [
    `${item.quantity ?? 1} × ${item.photoName || 'Photo'}${item.artistName ? ' by ' + item.artistName : ''}`,
    [item.printLabel, item.size, item.material].filter(Boolean).join(' · '),
    item.details || '',
    item.exhibitionTitle ? 'Exhibition: ' + item.exhibitionTitle : '',
    `${formatMoney(item.unitPrice ?? 0)} each – ${formatMoney(item.lineTotal ?? 0)}`,
  ].filter(Boolean)
}

function totalsLines(order: OrderMailDoc): string[] {
  return [
    `Items: ${formatMoney(order.subtotal ?? 0)}`,
    `Shipping: ${formatMoney(order.shippingCost ?? 0)}`,
    `Total: ${formatMoney(order.total ?? 0)}`,
    order.vatAmount ? `${order.vatNote}: ${formatMoney(order.vatAmount)}` : order.vatNote || '',
  ].filter(Boolean)
}

function sellerLines(settings: ShopSettings): string[] {
  const site = settings.site

  return [...operatorAddressLines(site), (site.operatorEmail || '').trim()].filter(Boolean)
}

function items(order: OrderMailDoc): OrderMailItem[] {
  return order.items || []
}

// ---------- The e-mails ----------

// To the buyer, right after the payment
export function orderConfirmationMail(
  order: OrderMailDoc,
  settings: ShopSettings,
  base: string,
): MailMessage | null {
  if (!order.customerEmail) {
    return null
  }

  const terms = termsText(settings.site)
  const withdrawal = withdrawalText(settings.site)
  const address = addressLines(order.shippingAddress)
  const intro = `Thank you for your order${order.customerName ? ', ' + order.customerName : ''}! We have received your payment and will ship your prints as soon as possible.`
  const summary = [
    `Order ${order.orderNumber}`,
    '',
    ...items(order).flatMap((item) => [...itemLines(item), '']),
    ...totalsLines(order),
    '',
    ...(order.deliveryTime ? ['Delivery time: ' + order.deliveryTime, ''] : []),
    ...(address.length ? ['Shipping to:', ...address, ''] : []),
    'Seller:',
    ...sellerLines(settings),
    '',
    // Product safety (GPSR)
    'Manufacturer:',
    ...settings.manufacturer.split('\n'),
    ...(settings.safetyInformation
      ? ['', 'Safety information: ' + settings.safetyInformation]
      : []),
    '',
    'You will get another e-mail when your order has been shipped.',
    '',
    // Withdrawal function of the website (Art. 11a Directive 2011/83/EU)
    `Withdraw from the contract here: ${base}/withdrawal`,
  ]

  return {
    to: order.customerEmail,
    replyTo: settings.shopEmail || undefined,
    subject: `Your order ${order.orderNumber} at ${SITE_NAME}`,
    lines: [
      intro,
      '',
      ...summary,
      '',
      '----------------------------------------',
      legalTextToPlain(withdrawal),
      '',
      '----------------------------------------',
      'TERMS AND CONDITIONS',
      '',
      legalTextToPlain(terms),
    ],
    html: [
      htmlLines([intro]),
      summary
        .join('\n')
        .split('\n\n')
        .map((block) => htmlLines(block.split('\n')))
        .join('\n'),
      '<hr>',
      legalTextToHtml(withdrawal),
      '<hr>',
      '<h2>Terms and conditions</h2>',
      legalTextToHtml(terms),
    ].join('\n'),
  }
}

// To the buyer, when the payment method takes a few days (e.g. SEPA direct debit): the order is
// received, the copies are held, the confirmation with all details follows with the payment
export function orderReceivedMail(order: OrderMailDoc, settings: ShopSettings): MailMessage | null {
  if (!order.customerEmail) {
    return null
  }

  return {
    to: order.customerEmail,
    replyTo: settings.shopEmail || undefined,
    subject: `Order ${order.orderNumber} received – payment pending`,
    lines: [
      `Thank you for your order${order.customerName ? ', ' + order.customerName : ''}! We have received order ${order.orderNumber}.`,
      '',
      'Your payment method takes a few days. Your prints are reserved for you; as soon as the payment has arrived you get the order confirmation with all details, the terms and the instructions on withdrawal.',
      '',
      ...items(order).flatMap((item) => [...itemLines(item), '']),
      ...totalsLines(order),
      '',
      'Seller:',
      ...sellerLines(settings),
    ],
  }
}

// To the shop: a new paid order
export function orderNotificationMail(
  order: OrderMailDoc,
  settings: ShopSettings,
  base: string,
): MailMessage | null {
  if (!settings.shopEmail) {
    return null
  }

  return {
    to: settings.shopEmail,
    replyTo: order.customerEmail || undefined,
    subject: `New order ${order.orderNumber} (${formatMoney(order.total ?? 0)})`,
    lines: [
      `New paid order ${order.orderNumber}`,
      '',
      ...items(order).flatMap((item) => [...itemLines(item), '']),
      ...totalsLines(order),
      '',
      'Buyer: ' + [order.customerName, order.customerEmail].filter(Boolean).join(', '),
      ...addressLines(order.shippingAddress),
      '',
      `Open in the admin: ${base}/admin/collections/orders/${order.id}`,
    ],
  }
}

// To the buyer, when the status is set to "Shipped" (src/backend/collections/Orders.ts)
export function shippedMail(order: OrderMailDoc, settings: ShopSettings): MailMessage | null {
  if (!order.customerEmail) {
    return null
  }

  const trackingUrl =
    order.trackingUrl && /^https:\/\/\S+$/.test(order.trackingUrl) ? order.trackingUrl : ''

  return {
    to: order.customerEmail,
    replyTo: settings.shopEmail || undefined,
    subject: `Your order ${order.orderNumber} has been shipped`,
    lines: [
      `Good news${order.customerName ? ', ' + order.customerName : ''}: your order ${order.orderNumber} is on its way.`,
      '',
      ...items(order).map(
        (item) => `${item.quantity ?? 1} × ${item.photoName || 'Photo'} – ${item.printLabel || ''}`,
      ),
      '',
      ...(order.trackingNumber ? ['Tracking number: ' + order.trackingNumber] : []),
      ...(trackingUrl ? ['Track your parcel: ' + trackingUrl] : []),
      '',
      `Thank you for supporting ${SITE_NAME}!`,
    ],
  }
}

// To the shop: a visitor asks for the price of a print
export function priceRequestMail(
  request: PriceRequestMail,
  settings: ShopSettings,
  base: string,
): MailMessage | null {
  if (!settings.shopEmail) {
    return null
  }

  return {
    to: settings.shopEmail,
    replyTo: request.email,
    subject: `Price request: ${request.photoName} (${request.printLabel})`,
    lines: [
      `Price request for “${request.photoName}” – ${request.printLabel}`,
      'Exhibition: ' + request.exhibitionTitle,
      'Photo: ' + request.photoUrl,
      '',
      'From: ' + [request.name, request.email].filter(Boolean).join(', '),
      '',
      request.message || '(no message)',
      '',
      `Reply to this e-mail to answer. Admin: ${base}/admin/collections/price-requests/${request.id}`,
    ],
  }
}

// Withdrawal through the website (Art. 11a Directive 2011/83/EU): acknowledgement of receipt to
// the buyer (only to the address stored with the order) and a note to the shop
export function withdrawalMails(withdrawal: WithdrawalMail, settings: ShopSettings): MailMessage[] {
  const when =
    withdrawal.receivedAt.toLocaleString('en-GB', { timeZone: 'Europe/Vienna' }) + ' (Vienna time)'
  const details = [
    'Received on: ' + when,
    'Name: ' + withdrawal.name,
    ...(withdrawal.statement ? ['Statement: ' + withdrawal.statement] : []),
  ]
  const acknowledgement: MailMessage = {
    to: withdrawal.customerEmail,
    replyTo: settings.shopEmail || undefined,
    subject: `Acknowledgement of your withdrawal – order ${withdrawal.orderNumber}`,
    lines: [
      `We have received your withdrawal from the contract ${withdrawal.orderNumber}.`,
      '',
      ...details,
      '',
      'Please send the goods back within 14 days to:',
      ...sellerLines(settings),
      '',
      'We will refund the payment as described in the instructions on withdrawal.',
    ],
  }

  return settings.shopEmail
    ? [
        acknowledgement,
        {
          to: settings.shopEmail,
          replyTo: withdrawal.customerEmail,
          subject: `Withdrawal: order ${withdrawal.orderNumber}`,
          lines: [
            `Withdrawal from order ${withdrawal.orderNumber}.`,
            '',
            ...details,
            'E-mail: ' + withdrawal.customerEmail,
          ],
        },
      ]
    : [acknowledgement]
}
