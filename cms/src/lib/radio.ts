// The radio pages (/radio and /radio/<month>, src/templates/radio.html), built on the server:
// the song of the month with its text and reference songs, the earlier songs, the playlists.
// Everything is loaded the way an anonymous visitor sees it. The players are only placeholders
// here (link "Open on …" + data attributes); public/js/radio.js loads a player after the visitor
// agreed to that service (public/js/consent.js).
import type { Payload } from 'payload'

import { REFERENCE_ROLES } from '../collections/SongPicks'
import type { RadioSetting, SongPick } from '../payload-types'
import { todayInVienna } from './events'
import { imageHtml } from './image-html'
import { PROVIDER_NAMES, parseMusicLink, type MusicLink } from './music-links'
import { jsonLdScript, mediaOgImage, ogImageValues } from './page'
import { escapeHtml } from './html'
import { summarize } from './render-template'
import { absolute, asMedia, imageUrl, isImage } from './media-url'
import { htmlParagraphs } from './site-settings'
import { SITE_NAME } from './site-identity'
import { formattedTextToHtml } from './text-format'

// "2026-12" of today in Vienna
export function currentMonth(): string {
  return todayInVienna().slice(0, 7)
}

// A song of the month comes out on the 1st of its month ("2027-01" → "2027-01-01")
export function releaseDay(month: string): string {
  return `${month}-01`
}

// Published picks that are out already (month up to the current one), newest month first.
// A pick published ahead of its month is only announced on the start page (src/lib/hub.ts).
// 100 months are more than eight years of songs.
export async function findPublishedPicks(payload: Payload): Promise<SongPick[]> {
  const result = await payload.find({
    collection: 'song-picks',
    where: { month: { less_than_equal: currentMonth() } },
    depth: 1,
    limit: 100,
    sort: '-month',
    overrideAccess: false,
  })

  return result.docs
}

// Published picks of this and the coming months (to announce them on the start page around the
// 1st of their month), earliest first
export async function findComingPicks(payload: Payload): Promise<SongPick[]> {
  const result = await payload.find({
    collection: 'song-picks',
    where: { month: { greater_than_equal: currentMonth() } },
    depth: 1,
    limit: 3,
    sort: 'month',
    overrideAccess: false,
  })

  return result.docs
}

// The song of the month that is out now (the newest published one up to this month), or null
export async function findCurrentPick(payload: Payload): Promise<SongPick | null> {
  const result = await payload.find({
    collection: 'song-picks',
    where: { month: { less_than_equal: currentMonth() } },
    depth: 1,
    limit: 1,
    sort: '-month',
    overrideAccess: false,
  })

  return result.docs[0] || null
}

export async function getRadioSettings(payload: Payload): Promise<RadioSetting> {
  return payload.findGlobal({ slug: 'radio-settings', depth: 0, overrideAccess: true })
}

// "2026-12" → "December 2026"
export function monthLabel(month: string): string {
  const [year, number] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year, (number || 1) - 1, 1))

  return Number.isNaN(date.getTime())
    ? month
    : date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

export function pickPath(pick: Pick<SongPick, 'month'>): string {
  return `/radio/${pick.month}`
}

function listenLinks(pick: SongPick): MusicLink[] {
  return (pick.listenLinks || [])
    .map((row) => parseMusicLink(row.url))
    .filter((link): link is MusicLink => link !== null)
}

// Placeholder of a player: the "Open on …" link works without JavaScript and without consent;
// radio.js turns it into the consent notice or the player. "lazy" = only a "Listen" button first.
export function playerHtml(link: MusicLink, title: string, lazy = false): string {
  return (
    `<div class="music_player${link.height === null ? ' music_player_video' : ''}"` +
    ` data-provider="${link.provider}" data-embed="${escapeHtml(link.embedUrl)}"` +
    (link.height === null ? '' : ` data-height="${link.height}"`) +
    ` data-title="${escapeHtml(title)}"${lazy ? ' data-lazy="true"' : ''}>` +
    `<a class="music_open" href="${escapeHtml(link.openUrl)}" rel="noopener">Open on ${PROVIDER_NAMES[link.provider]} ›</a>` +
    '</div>'
  )
}

function roleLabel(role: string | null | undefined): string {
  return REFERENCE_ROLES.find((entry) => entry.value === role)?.label || ''
}

function referenceAnchor(pick: SongPick, number: number): string {
  return `ref-${pick.month}-${number}`
}

// The whole song: heading, image, player, "also on", text, reference songs
export function pickHtml(pick: SongPick, options: { current: boolean }): string {
  const links = listenLinks(pick)
  const references = pick.references || []
  const songTitle = `${pick.title} – ${pick.artist}`
  const image = asMedia(pick.image)
  const label = options.current
    ? `Song of the month · ${monthLabel(pick.month)}`
    : monthLabel(pick.month)

  // "[2]" in the text → link to reference song 2 (only numbers that exist)
  const inline = (line: string) =>
    line.replace(/\[(\d{1,2})\]/g, (match, digits: string) => {
      const number = Number(digits)

      return number >= 1 && number <= references.length
        ? `<a class="ref_link" href="#${referenceAnchor(pick, number)}">[${number}]</a>`
        : match
    })

  const referencesHtml = references.length
    ? '<section class="song_references">' +
      '<h3>The parts of this song</h3><ol>' +
      references
        .map((reference, index) => {
          const link = parseMusicLink(reference.url)
          const name = [reference.title, reference.artist].filter(Boolean).join(' – ')

          return (
            `<li id="${referenceAnchor(pick, index + 1)}">` +
            `<p class="reference_role">${escapeHtml(roleLabel(reference.role))}</p>` +
            `<p class="reference_title">${escapeHtml(name)}</p>` +
            (reference.note?.trim()
              ? `<p class="reference_note">${escapeHtml(reference.note.trim())}</p>`
              : '') +
            (link ? playerHtml(link, name, true) : '') +
            '</li>'
          )
        })
        .join('') +
      '</ol></section>'
    : ''

  return (
    `<article class="song" id="song-${escapeHtml(pick.month)}">` +
    `<p class="song_label">${escapeHtml(label)}</p>` +
    `<h2 class="song_title">${escapeHtml(pick.title)}</h2>` +
    `<p class="song_artist">${escapeHtml(pick.artist)}</p>` +
    (isImage(image)
      ? `<div class="song_image">${imageHtml(image, {
          size: 'medium',
          sizes: '(max-width: 600px) 100vw, 40rem',
          alt: image.alt || songTitle,
          priority: true,
        })}</div>`
      : '') +
    (links[0] ? playerHtml(links[0], songTitle) : '') +
    (links.length > 1
      ? `<p class="also_on">Also on ${links
          .slice(1)
          .map(
            (link) =>
              `<a href="${escapeHtml(link.openUrl)}" rel="noopener">${PROVIDER_NAMES[link.provider]}</a>`,
          )
          .join(' · ')}</p>`
      : '') +
    (pick.text?.trim()
      ? `<div class="song_text">${formattedTextToHtml(pick.text, { headingLevel: 3, inline })}</div>`
      : '') +
    referencesHtml +
    '</article>'
  )
}

// The song of the month as a block for the start page (src/lib/hub.ts): label, image, song,
// artist, its player (placeholder, public/js/radio.js) and the way to the radio. "top" = it is the
// first thing on the page, so its image loads with high priority.
export function radioFeatureHtml(pick: SongPick, top: boolean): string {
  const link = listenLinks(pick)[0]
  const songTitle = `${pick.title} – ${pick.artist}`
  const image = asMedia(pick.image)

  return (
    '<section class="radio_feature" aria-labelledby="radio_feature_title">' +
    `<p class="song_label">Song of the month · ${escapeHtml(monthLabel(pick.month))}</p>` +
    '<div class="radio_feature_body">' +
    (isImage(image)
      ? `<a class="radio_feature_image" href="/radio" tabindex="-1">${imageHtml(image, {
          size: 'medium',
          sizes: '(max-width: 600px) 100vw, 22rem',
          alt: image.alt || songTitle,
          priority: top,
          lazy: !top,
        })}</a>`
      : '') +
    '<div class="radio_feature_text">' +
    `<h2 class="song_title" id="radio_feature_title">${escapeHtml(pick.title)}</h2>` +
    `<p class="song_artist">${escapeHtml(pick.artist)}</p>` +
    (link ? playerHtml(link, songTitle) : '') +
    '<p class="radio_feature_more"><a href="/radio">To the radio ›</a></p>' +
    '</div></div></section>'
  )
}

// The radio on the start page (src/lib/hub.ts → topOfPageHtml): the song of the month that is out,
// and – when no exhibition or event with a fixed date is coming – the playlists with their preview
// players. '' if there is nothing to show at that place.
export function radioBlockHtml(
  pick: SongPick | null,
  settings: RadioSetting | null,
  place: { top: boolean; quiet: boolean },
): string {
  const song = pick ? radioFeatureHtml(pick, place.top) : ''
  const playlists = place.quiet && settings ? playlistsHtml(settings) : ''

  return song + (playlists ? `<div class="radio_playlists">${playlists}</div>` : '')
}

// The earlier songs: month, song, artist, the start of the text, link to their page
export function earlierHtml(picks: SongPick[]): string {
  if (!picks.length) {
    return ''
  }

  return (
    '<section class="earlier_songs" aria-labelledby="earlier_title">' +
    '<h2 class="section_title" id="earlier_title">Earlier songs of the month</h2><ul>' +
    picks
      .map((pick) => {
        const excerpt = summarize((pick.text || '').replace(/^##\s+/gm, ''), 140)

        return (
          `<li><a href="${escapeHtml(pickPath(pick))}">` +
          `<span class="earlier_month">${escapeHtml(monthLabel(pick.month))}</span>` +
          `<span class="earlier_title">${escapeHtml(pick.title)} – ${escapeHtml(pick.artist)}</span>` +
          '</a>' +
          (excerpt ? `<p class="earlier_text">${escapeHtml(excerpt)}</p>` : '') +
          '</li>'
        )
      })
      .join('') +
    '</ul></section>'
  )
}

// The playlists of the collective with a preview: a player (after consent, like the songs) when
// the link is a playlist the service can embed, otherwise just the link (e.g. a profile page)
export function playlistsHtml(settings: RadioSetting): string {
  const playlists = [
    ['Spotify', settings.playlistSpotify],
    ['SoundCloud', settings.playlistSoundcloud],
    ['YouTube', settings.playlistYoutube],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]?.trim()))

  if (!playlists.length) {
    return ''
  }

  return (
    '<section class="playlists" aria-labelledby="playlists_title">' +
    '<h2 class="section_title" id="playlists_title">Playlists</h2>' +
    playlists
      .map(([name, url]) => {
        const link = parseMusicLink(url)

        return (
          '<div class="playlist">' +
          `<p class="playlist_name">On ${name}</p>` +
          (link
            ? playerHtml(link, `${SITE_NAME} playlist on ${name}`)
            : `<a class="playlist_link" href="${escapeHtml(url.trim())}" rel="noopener">Follow the playlist on ${name} ›</a>`) +
          '</div>'
        )
      })
      .join('') +
    '</section>'
  )
}

// JSON-LD "MusicRecording" with the reference songs as "isBasedOn"
export function pickJsonLd(pick: SongPick, base: string) {
  const image = absolute(base, imageUrl(asMedia(pick.image)))
  const links = listenLinks(pick)

  return {
    '@context': 'https://schema.org',
    '@type': 'MusicRecording',
    name: pick.title,
    byArtist: { '@type': 'MusicGroup', name: pick.artist },
    url: base + pickPath(pick),
    image: image || undefined,
    sameAs: links.length ? links.map((link) => link.openUrl) : undefined,
    description: summarize(pick.text, 300) || undefined,
    isBasedOn: (pick.references || []).length
      ? (pick.references || []).map((reference) => ({
          '@type': 'MusicRecording',
          name: reference.title,
          byArtist: reference.artist
            ? { '@type': 'MusicGroup', name: reference.artist }
            : undefined,
          url: parseMusicLink(reference.url)?.openUrl,
        }))
      : undefined,
    publisher: { '@type': 'Organization', name: SITE_NAME, url: base },
  }
}

// Page values for /radio (current = newest pick, earlier = the rest) and /radio/<month>
// (current = that pick, earlier = all others)
export function radioPageValues(
  settings: RadioSetting,
  current: SongPick | null,
  earlier: SongPick[],
  base: string,
  single: boolean,
): Record<string, string> {
  const og = mediaOgImage(
    asMedia(current?.image),
    current ? `${current.title} – ${current.artist}` : '',
  )

  return {
    intro: single ? '' : htmlParagraphs(settings.intro),
    backLink: single
      ? '<p class="back_link"><a href="/radio">‹ All songs of the month</a></p>'
      : '',
    songHtml: current
      ? pickHtml(current, {
          current: !single || earlier.every((pick) => pick.month < current.month),
        })
      : '<p class="radio_empty">The first song of the month is coming soon.</p>',
    playlists: playlistsHtml(settings),
    earlier: earlierHtml(earlier),
    jsonLd: current ? jsonLdScript(pickJsonLd(current, base)) : '',
    ...(og ? ogImageValues(og) : {}),
  }
}
