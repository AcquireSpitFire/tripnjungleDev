// The HTML of the start page as hub (src/app/route.ts → src/web/templates/index.html; what it
// announces: src/domain/coming-up.ts), built on the server so it is in the HTML right away
// (search engines, no jumping while loading):
//   - the poster of what comes next (exhibition, event, playlist release or song of the month),
//     large, at the top
//   - "Coming up": the other upcoming exhibitions and events, by date (a swipeable strip on phones)
//   - one tile per shown section (Site settings → Sections: order, teaser text and image)
// Everything is loaded the way an anonymous visitor sees it. Poster links with an intro video
// carry data-intro for public/js/pages/intro.js, the only script of the page.
import type { Media } from '../payload-types'
import { SONG_KIND, type ComingUpItem } from '../domain/coming-up'
import { isImage } from '../domain/media-url'
import type { VisibleSection } from '../domain/sections'
import { html, type SafeHtml } from '../shared/html'
import { imageHtml } from './image-html'

// How many items "Coming up" shows (the rest: /events)
const MAX_COMING_UP = 6

// A poster's link (with data-intro for an intro video) or a plain block around its content
function posterLink(item: ComingUpItem, content: SafeHtml): SafeHtml {
  if (!item.href) {
    return html`<div class="poster_locked">${content}</div>`
  }

  const rel = item.external && html` rel="noopener"`
  const intro = item.introId && html` data-id="${item.introId}" data-intro="true"`

  return html`<a href="${item.href}"${rel}${intro}>${content}</a>`
}

function posterBlockHtml(item: ComingUpItem & { poster: Media }): SafeHtml {
  const image = imageHtml(item.poster, {
    size: 'large',
    sizes: '(max-width: 600px) 100vw, min(100vw, 70vh)',
    alt: item.poster.alt || `Poster: ${item.title}`,
    priority: true,
  })

  return html`<div id="front_poster" class="poster">${posterLink(item, image)}</div>`
}

// The large poster at the top: the first item that has one
export function frontPosterHtml(items: ComingUpItem[]): {
  html: SafeHtml | null
  item: ComingUpItem | null
} {
  const item = items.find((candidate) => candidate.poster) || null

  return item?.poster
    ? { html: posterBlockHtml(item as ComingUpItem & { poster: Media }), item }
    : { html: null, item: null }
}

// Where the radio block goes: "top" = first thing on the page (its image loads with priority),
// "quiet" = no exhibition or event with a fixed date is coming (then the playlists come along)
export type RadioPlace = { top: boolean; quiet: boolean }

// The top of the start page with the radio (radioBlock builds the song of the month – and in a
// quiet time the playlists – for its place; null while the radio is off or has nothing to show):
//   - an exhibition or event with a fixed date is coming → its poster, the radio right below it
//   - otherwise (only "coming soon" or nothing) → the radio is the top; undated posters go to
//     "Coming up"
// Without a radio block it is the large poster as before. "item" = the item shown as the poster
// (left out of "Coming up").
export function topOfPageHtml(
  items: ComingUpItem[],
  radioBlock: ((place: RadioPlace) => SafeHtml | null) | null,
): { html: SafeHtml | null; item: ComingUpItem | null } {
  const fixed = items.filter((item) => item.date !== null && item.kind !== SONG_KIND)

  if (!fixed.length) {
    const radio = radioBlock?.({ top: true, quiet: true }) || null

    return radio ? { html: radio, item: null } : frontPosterHtml(items)
  }

  const front = frontPosterHtml(fixed)
  const radio = radioBlock?.({ top: !front.item, quiet: false }) || null

  return radio ? { html: html`${front.html}${radio}`, item: front.item } : frontPosterHtml(items)
}

// "Coming up" below the top: the other items (with or without poster), at most
// MAX_COMING_UP, and the link to all events while that section is shown
export function comingUpHtml(
  items: ComingUpItem[],
  skip: ComingUpItem | null,
  eventsShown: boolean,
): SafeHtml | null {
  const shown = items.filter((item) => item !== skip).slice(0, MAX_COMING_UP)

  if (!shown.length) {
    return null
  }

  const entries = shown.map((item) => {
    const caption = [item.kind, item.title, item.dateLabel].filter(Boolean).join(' · ')
    const image = item.poster
      ? imageHtml(item.poster, {
          size: 'medium',
          sizes: '(max-width: 600px) 70vw, 25vw',
          alt: item.poster.alt || `Poster: ${item.title}`,
          lazy: true,
        })
      : html`<span class="upcoming_placeholder">${item.title}</span>`

    return posterLink(item, html`${image}<p class="upcoming_caption">${caption}</p>`)
  })
  const all = eventsShown && html`<p class="coming_up_all"><a href="/events">All events ›</a></p>`

  return html`<section class="coming_up" aria-labelledby="coming_up_title"><h2 class="section_title" id="coming_up_title">Coming up</h2><div class="upcoming">${entries}</div>${all}</section>`
}

// One tile per shown section, in the order of Site settings → Sections – except sections without
// a tile (About). The teaser images come from findTeaserImages (src/services/sections.ts).
export function sectionTilesHtml(sections: VisibleSection[], images: Map<string, Media>): SafeHtml {
  const tiles = sections.map((section) => {
    const image =
      section.teaserImageId === null ? null : images.get(String(section.teaserImageId)) || null
    const visual = isImage(image)
      ? imageHtml(image, {
          size: 'medium',
          sizes: '(max-width: 600px) 100vw, 33vw',
          alt: '',
          lazy: true,
        })
      : html`<span class="tile_placeholder" aria-hidden="true"></span>`
    const text = section.teaserText && html`<p class="tile_text">${section.teaserText}</p>`

    return html`<a class="tile" href="${section.path}">${visual}<h3 class="tile_title">${section.label}</h3>${text}</a>`
  })

  return html`<section class="sections" aria-labelledby="sections_title"><h2 class="section_title" id="sections_title">Explore</h2><div class="tile_grid">${tiles}</div></section>`
}
