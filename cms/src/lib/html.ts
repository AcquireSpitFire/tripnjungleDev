// Escaping for HTML and for JSON inside a <script> block: the two functions every piece of HTML
// the server builds goes through (pages, e-mails, the text format). No other dependencies, so every
// layer may use them.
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
