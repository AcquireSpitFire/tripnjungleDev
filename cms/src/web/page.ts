// Shared values of the HTML pages (src/web/templates/partials/head.html). Every page sets title,
// description, robots, canonical and its preview image (ogImageValues); siteName, ogType and
// twitterCard have defaults (src/web/render-template.ts).
import type { Media } from '../payload-types'
import { html, jsonForScript, SafeHtml, trustedHtml } from '../shared/html'
import { htmlResponse, renderTemplate, type TemplateValues } from './render-template'
import type { NavValues } from './section-pages'
import { firstSize } from '../domain/media-sizes'
import { absolute, isImage } from '../domain/media-url'
import { SITE_DESCRIPTION, SITE_NAME, serverUrl } from '../shared/site-identity'

// public/og-default.jpg
const DEFAULT_OG_IMAGE = { path: '/og-default.jpg', width: 1200, height: 630 }

export type OgImage = {
  url: string
  width?: number | null
  height?: number | null
  alt?: string | null
}

// {{ogImage}} and the size/alt tags of the preview image; without an image the default one
export function ogImageValues(image?: OgImage | null): { ogImage: string; ogImageMeta: SafeHtml } {
  const chosen: OgImage = image?.url
    ? image
    : {
        url: serverUrl() + DEFAULT_OG_IMAGE.path,
        width: DEFAULT_OG_IMAGE.width,
        height: DEFAULT_OG_IMAGE.height,
        alt: SITE_NAME,
      }
  const tags = [
    chosen.width && html`<meta property="og:image:width" content="${Number(chosen.width)}">`,
    chosen.height && html`<meta property="og:image:height" content="${Number(chosen.height)}">`,
    chosen.alt && html`<meta property="og:image:alt" content="${chosen.alt}">`,
  ].filter((tag) => tag instanceof SafeHtml)

  return {
    ogImage: chosen.url,
    ogImageMeta: html`${tags.map((tag, index) => html`${index > 0 && '\n\t'}${tag}`)}`,
  }
}

// The preview image of a photo: the "medium" size (1280 px) – large enough for every preview,
// quick for the crawlers. Videos have none.
export function mediaOgImage(media: Media | null | undefined, alt: string): OgImage | null {
  if (!isImage(media)) {
    return null
  }

  const size = firstSize(media, ['medium', 'large', 'thumb'])
  const url = absolute(serverUrl(), size?.url || media.url || null)

  return url
    ? {
        url,
        width: size ? size.width : media.width,
        height: size ? size.height : media.height,
        alt,
      }
    : null
}

// The JSON-LD block for {{{jsonLd}}}; null without data. jsonForScript makes the JSON safe inside
// the script block (it must not be HTML-escaped there).
export function jsonLdScript(data: unknown): SafeHtml | null {
  return data
    ? html`<script type="application/ld+json">${trustedHtml(jsonForScript(data))}</script>`
    : null
}

// A "not found" answer in the template of the page that was asked for (so the menu and the look
// stay): noindex, never cached, the default preview image. "values" sets title, heading,
// canonical and whatever else the template shows.
export function notFoundPage(template: string, values: TemplateValues): Response {
  return htmlResponse(
    renderTemplate(template, { ...ogImageValues(), robots: 'noindex', ...values }),
    {
      status: 404,
      cache: 'no-store',
    },
  )
}

// The photo page for a photo that is not there (or not public): /exhibition/…/photo/… and the
// short link /p/…
export function missingPhotoPage(nav: NavValues, canonical: string): Response {
  return notFoundPage('photo.html', {
    ...nav,
    ogType: 'article',
    canonical,
    title: 'Photo not found – ' + SITE_NAME,
    description: SITE_DESCRIPTION,
    jsonLd: '',
    photoState: 'missing',
    heading: 'Photo not found',
    backUrl: '/',
    backLabel: SITE_NAME,
    exhibitionUrl: '/exhibitions',
    exhibitionLabel: 'All exhibitions',
  })
}
