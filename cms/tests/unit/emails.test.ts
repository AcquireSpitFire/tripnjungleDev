// Golden master of the shop e-mails: every e-mail of src/services/shop/emails.ts, sent with a fixed
// order and fixed Site settings to a fake Payload, must stay exactly as in
// tests/unit/snapshots/emails.json. After a wanted change: UPDATE_SNAPSHOTS=1 npm run test:unit
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { describe, it } from 'node:test'

import type { Payload } from 'payload'

import type { Site } from '../../src/payload-types'
import {
  sendOrderConfirmation,
  sendOrderNotification,
  sendOrderReceived,
  sendPriceRequestEmail,
  sendShippedEmail,
  sendWithdrawalEmails,
  type OrderMailDoc,
} from '../../src/services/shop/emails'

const SNAPSHOT = path.join(process.cwd(), 'tests', 'unit', 'snapshots', 'emails.json')

const site = {
  operatorName: 'Tom <Tripnjungle>',
  operatorStreet: 'Street 1',
  operatorCity: '1010 Vienna',
  operatorCountry: 'Austria',
  operatorEmail: 'shop@tripnjungle.example',
  jurisdiction: 'at',
  shopEnabled: true,
  shopEmail: 'orders@tripnjungle.example',
  vatMode: 'small',
  safetyInformation: 'Keep away from fire & water.',
  shippingZones: [{ name: 'Austria', countries: ['AT'], cost: 9.9, deliveryTime: '3–5 days' }],
} as unknown as Site

const order: OrderMailDoc = {
  id: 7,
  orderNumber: 'TJ-2026-00007',
  customerName: 'Ana <b>',
  customerEmail: 'ana@example.com',
  items: [
    {
      photoName: 'Dawn & Dusk',
      artistName: 'Ben',
      exhibitionTitle: 'Open show',
      printLabel: 'A4',
      size: '21 × 29.7 cm',
      material: 'Fine art paper',
      details: 'Signed',
      quantity: 2,
      unitPrice: 120,
      lineTotal: 240,
    },
  ],
  subtotal: 240,
  shippingCost: 9.9,
  total: 249.9,
  vatNote: 'No VAT (small business)',
  vatAmount: 0,
  deliveryTime: '3–5 days',
  shippingAddress: {
    name: 'Ana',
    line1: 'Gasse 2',
    postalCode: '8010',
    city: 'Graz',
    country: 'AT',
  },
  trackingNumber: 'RR123',
  trackingUrl: 'https://track.example/RR123',
}

async function allMails(): Promise<unknown[]> {
  const mails: unknown[] = []
  const payload = {
    findGlobal: async () => site,
    sendEmail: async (message: unknown) => {
      mails.push(message)
    },
  } as unknown as Payload

  process.env.PAYLOAD_PUBLIC_SERVER_URL = 'https://tripnjungle.example'

  await sendOrderConfirmation(payload, order)
  await sendOrderReceived(payload, order)
  await sendOrderNotification(payload, order)
  await sendShippedEmail(payload, order)
  await sendPriceRequestEmail(payload, {
    id: 3,
    name: 'Ben',
    email: 'ben@example.com',
    message: 'How much is <it>?',
    photoName: 'Dawn',
    printLabel: 'A3',
    exhibitionTitle: 'Open show',
    photoUrl: 'https://tripnjungle.example/exhibition/open-show/photo/1',
  })
  await sendWithdrawalEmails(payload, {
    orderNumber: 'TJ-2026-00007',
    name: 'Ana',
    customerEmail: 'ana@example.com',
    statement: 'I withdraw.',
    receivedAt: new Date('2026-06-01T10:00:00Z'),
  })

  return mails
}

describe('shop e-mails', () => {
  it('stay exactly as in the snapshot', async () => {
    const mails = JSON.parse(JSON.stringify(await allMails()))

    if (process.env.UPDATE_SNAPSHOTS) {
      fs.writeFileSync(SNAPSHOT, JSON.stringify(mails, null, 2) + '\n')
    }

    assert.deepEqual(mails, JSON.parse(fs.readFileSync(SNAPSHOT, 'utf8')))
  })
})
