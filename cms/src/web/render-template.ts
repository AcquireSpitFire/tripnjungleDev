// Fill the HTML templates from src/web/templates with meta data.
//   {{key}}    → HTML-escaped (SafeHtml from html`…` is already escaped and goes in as it is)
//   {{{key}}}  → raw (only for HTML the server built itself, never for text from a visitor)
//   {{> name}} → the shared piece src/web/templates/partials/<name>.html (head, footer, scripts)
//   <!-- … --> → a note for developers, not sent to the browser
import fs from 'fs'
import path from 'path'

import { escapeHtml, SafeHtml } from '../shared/html'
import { PLAYER_HOSTS } from '../domain/music-links'
import { browserConfigJson } from './browser-config'
import { SITE_NAME, serverUrl } from '../shared/site-identity'

// Relative to the working directory (cms/), because the bundled code lives
// somewhere else in the build than the source file
const templatesDir = path.join(process.cwd(), 'src', 'web', 'templates')
const cache = new Map<string, string>()

// The comments of the templates are notes for developers (which file builds what): they are
// removed before a page is sent – a comment on lines of its own together with those lines.
function withoutComments(template: string): string {
  return template.replace(/^[ \t]*<!--[\s\S]*?-->[ \t]*\n/gm, '').replace(/<!--[\s\S]*?-->/g, '')
}

// The template with its partials put in (partials do not contain partials themselves)
function readTemplate(name: string): string {
  const cached = cache.get(name)

  if (cached && process.env.NODE_ENV === 'production') {
    return cached
  }

  const read = (file: string) =>
    withoutComments(fs.readFileSync(path.join(templatesDir, file), 'utf8').replace(/\r\n/g, '\n'))
  const html = read(name).replace(/\{\{> ([\w-]+)\}\}\n?/g, (_, partial: string) =>
    read(`partials/${partial}.html`),
  )

  cache.set(name, html)

  return html
}

// Values of the shared partials (head.html, scripts.html) a page does not have to set itself
const DEFAULT_VALUES: TemplateValues = {
  siteName: SITE_NAME,
  browserConfig: browserConfigJson(),
  ogType: 'website',
  twitterCard: 'summary_large_image',
}

// Version for /css/ and /js/: changes with every deploy (Railway sets the commit), otherwise with
// every server start. The pages link the files as /js/v-<version>/<file> (next.config.ts serves
// them from public/js/ and lets the browser keep them): a deploy gives new addresses, and the
// relative imports of the browser modules (import … from "./data.js") stay in the same version.
const assetVersion = (process.env.RAILWAY_GIT_COMMIT_SHA || Date.now().toString(36)).slice(0, 12)

function templateValue(value: string | SafeHtml | null | undefined): string {
  return value instanceof SafeHtml ? value.toString() : escapeHtml(value ?? '')
}

// null = nothing (for blocks that have nothing to show)
export type TemplateValues = Record<string, string | SafeHtml | null>

export function renderTemplate(name: string, pageValues: TemplateValues): string {
  const values = { ...DEFAULT_VALUES, ...pageValues }

  // One single pass: inserted values are never scanned again, so "{{key}}" typed into a
  // CMS text stays literal text (a second pass would expand it – content corruption and,
  // repeated, a huge response that exhausts the server memory).
  // Partials and the asset version are part of the template itself, put in before any value.
  return readTemplate(name)
    .replace(/((?:href|src)=")\/(css|js)\/([^"?#]+)"/g, `$1/$2/v-${assetVersion}/$3"`)
    .replace(
      /\{\{\{(\w+)\}\}\}|\{\{(\w+)\}\}/g,
      (_, rawKey: string | undefined, key: string | undefined) =>
        rawKey !== undefined ? String(values[rawKey] ?? '') : templateValue(values[key ?? '']),
    )
}

// Shortens a description to meta length
export function summarize(text: string | null | undefined, max = 160): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim()

  if (clean.length <= max) {
    return clean
  }

  return clean.slice(0, max - 1).replace(/\s+\S*$/, '') + '…'
}

// Content security policy for the frontend pages (not for /admin, which has its own rules).
// Allowed: own scripts/styles/images, the YouTube player (API script + iframe) and the players of
// Spotify and SoundCloud (iframe only), nothing else.
// Inline scripts are not allowed; the JSON-LD is a data block and is not executed.
function contentSecurityPolicy(): string {
  // Media URLs are absolute on the server address; if the page is opened under a different
  // address (e.g. a preview domain), that origin has to be allowed
  const self = `'self' ${serverUrl()}`

  return [
    "default-src 'self'",
    `script-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://s.ytimg.com`,
    "style-src 'self'",
    `img-src ${self} data:`,
    `media-src ${self}`,
    `connect-src ${self}`,
    // Players only from the music/video services (src/domain/music-links.ts)
    `frame-src ${[...PLAYER_HOSTS, 'https://www.youtube.com'].join(' ')}`,
    "font-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'self'",
    'upgrade-insecure-requests',
  ].join('; ')
}

export function htmlResponse(html: string, init?: { status?: number; cache?: string }): Response {
  return new Response(html, {
    status: init?.status ?? 200,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': init?.cache ?? 'public, s-maxage=60, stale-while-revalidate=600',
      'Content-Security-Policy': contentSecurityPolicy(),
    },
  })
}
