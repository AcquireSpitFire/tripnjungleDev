// Escaping for HTML and for JSON inside a <script> block, and html`…` that escapes by itself:
// every piece of HTML the server builds goes through them (pages, e-mails, the text format). No
// other dependencies, so every layer may use them.
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

// "</script>" inside the JSON-LD must not end the script tag
export function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

// HTML the server built itself (with html`…`): inserted as it is, never escaped a second time
export class SafeHtml {
  constructor(private readonly value: string) {}

  toString(): string {
    return this.value
  }
}

export type HtmlValue = SafeHtml | string | number | null | undefined | false | readonly HtmlValue[]

function htmlPart(value: HtmlValue): string {
  if (value instanceof SafeHtml) {
    return value.toString()
  }

  if (Array.isArray(value)) {
    return value.map(htmlPart).join('')
  }

  return value === null || value === undefined || value === false ? '' : escapeHtml(value)
}

// html`<p class="x">${text}</p>`: every value is escaped – unless it is SafeHtml (another
// html`…`). Lists are joined without separator; null, undefined and false give nothing, so
// ${condition && html`…`} works. Building HTML this way, a forgotten escapeHtml cannot happen.
export function html(strings: TemplateStringsArray, ...values: HtmlValue[]): SafeHtml {
  return new SafeHtml(
    strings.reduce((result, text, index) => result + htmlPart(values[index - 1]) + text),
  )
}

// HTML that was escaped elsewhere (an older helper that returns a string) as SafeHtml. Never for
// text from a visitor or an editor.
export function trustedHtml(value: string): SafeHtml {
  return new SafeHtml(value)
}
