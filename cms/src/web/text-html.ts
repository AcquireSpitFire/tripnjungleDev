// Text of the settings and documents as HTML for the templates: paragraphs, lists, mail and web
// links, dates. Every value is escaped here (html`…`); null = nothing to show.
import { html, type SafeHtml } from '../shared/html'
import { splitParagraphs } from '../shared/text'

// Textarea → <p>…</p> per paragraph (blank line), line break inside → <br>
export function htmlParagraphs(text: string | null | undefined): SafeHtml | null {
  const paragraphs = splitParagraphs(text).map((block, index) => {
    const lines = block.split('\n').map((line, row) => html`${row > 0 && html`<br>`}${line}`)

    return html`${index > 0 && '\n'}<p>${lines}</p>`
  })

  return paragraphs.length ? html`${paragraphs}` : null
}

// Textarea → <ul><li>…</li></ul>, one line = one item
export function htmlList(text: string | null | undefined): SafeHtml | null {
  const items = (text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  return items.length ? html`<ul>${items.map((line) => html`<li>${line}</li>`)}</ul>` : null
}

// Mark a missing required detail visibly so it is noticed before going live
export function htmlRequired(value: string | null | undefined, label: string): SafeHtml {
  const clean = (value || '').trim()

  return clean
    ? html`${clean}`
    : html`<mark>[${label} – fill in under Admin → Site settings]</mark>`
}

// "mailto:" link target with the address parts URL-encoded: characters like "?" or "&" in
// an address could otherwise add hidden recipients or a prefilled text (?bcc=…, &body=…)
export function mailtoHref(email: string): string {
  const at = email.lastIndexOf('@')

  if (at <= 0) {
    return 'mailto:' + encodeURIComponent(email)
  }

  return (
    'mailto:' +
    encodeURIComponent(email.slice(0, at)) +
    '@' +
    encodeURIComponent(email.slice(at + 1))
  )
}

export function htmlMailLink(value: string | null | undefined, label: string): SafeHtml {
  const clean = (value || '').trim()

  return clean ? html`<a href="${mailtoHref(clean)}">${clean}</a>` : htmlRequired('', label)
}

export function htmlUrlLink(value: string | null | undefined): SafeHtml | null {
  const clean = (value || '').trim()

  return /^https?:\/\//.test(clean) ? html`<a href="${clean}" rel="noopener">${clean}</a>` : null
}

export function formatLongDate(value: string | null | undefined): string {
  const date = value ? new Date(value) : new Date()

  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}
