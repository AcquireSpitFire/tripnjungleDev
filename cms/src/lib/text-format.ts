// The simple text format of longer admin textareas (legal texts, the texts of the radio):
//   blank line            new paragraph (a single line break stays a line break)
//   "## Heading"          heading
//   lines with "- " / "— "  a list, when every line of the block starts like that
// Every value is escaped; only the tags made here are HTML. Kept apart from text.ts, which has no
// HTML in it.
import { escapeHtml } from './render-template'
import { normalizeNewlines, splitParagraphs } from './text'

type FormatOptions = {
  // Level of the headings ("## "): 2 for whole pages, 3 inside a section
  headingLevel?: 2 | 3
  // Extra markup on an already escaped line, e.g. "[1]" → link (radio references). Must only add
  // tags for patterns it fully controls.
  inline?: (escapedLine: string) => string
}

export function formattedTextToHtml(text: string, options: FormatOptions = {}): string {
  const level = options.headingLevel || 2
  const inline = options.inline || ((line: string) => line)
  const line = (value: string) => inline(escapeHtml(value))

  return splitParagraphs(text)
    .map((block) => {
      if (block.startsWith('## ')) {
        return `<h${level}>${line(block.slice(3).trim())}</h${level}>`
      }

      const lines = block.split('\n').map((entry) => entry.trim())

      if (lines.every((entry) => /^(—|-)\s/.test(entry))) {
        return `<ul>${lines.map((entry) => `<li>${line(entry.replace(/^(—|-)\s+/, ''))}</li>`).join('')}</ul>`
      }

      return `<p>${lines.map(line).join('<br>')}</p>`
    })
    .join('\n')
}

// Plain text for e-mails ("## Heading" → "HEADING")
export function formattedTextToPlain(text: string): string {
  return normalizeNewlines(text).replace(/^## (.*)$/gm, (_, heading: string) =>
    heading.toUpperCase(),
  )
}
