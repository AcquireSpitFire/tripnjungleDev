// Sends the shop's e-mails (./messages.ts) through Payload's e-mail adapter (SMTP,
// src/backend/payload.config.ts): the plain-text part as written, the HTML part in the shop's
// layout with every value escaped.
import type { Payload } from 'payload'

import { escapeHtml } from '../../../shared/html'
import { SITE_NAME } from '../../../shared/site-identity'

// One e-mail. "lines" is the plain text; blank lines separate the paragraphs of the HTML part,
// unless "html" (already escaped) is given.
export type MailMessage = {
  to: string
  subject: string
  lines: string[]
  html?: string
  replyTo?: string
}

export function htmlLines(lines: string[]): string {
  return `<p>${lines.map(escapeHtml).join('<br>')}</p>`
}

function layout(body: string, base: string): string {
  return `<!DOCTYPE html><html lang="en"><body style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111;max-width:640px;margin:0 auto;padding:16px">${body}<p style="color:#666;font-size:13px;margin-top:32px">${escapeHtml(SITE_NAME)} · <a href="${escapeHtml(base)}">${escapeHtml(base.replace(/^https?:\/\//, ''))}</a></p></body></html>`
}

// The e-mail as the adapter takes it: text and HTML part
export function toEmail(message: MailMessage, base: string) {
  const blocks: string[][] = [[]]

  for (const line of message.lines) {
    if (line === '') {
      blocks.push([])
    } else {
      blocks[blocks.length - 1].push(line)
    }
  }

  return {
    to: message.to,
    replyTo: message.replyTo,
    subject: message.subject,
    text: message.lines.join('\n'),
    html: layout(
      message.html ??
        blocks
          .filter((block) => block.length)
          .map(htmlLines)
          .join('\n'),
      base,
    ),
  }
}

export async function sendMail(
  payload: Payload,
  message: MailMessage | null,
  base: string,
): Promise<void> {
  if (message) {
    await payload.sendEmail(toEmail(message, base))
  }
}
