// Links to music on Spotify, SoundCloud and YouTube (radio: song of the month and its reference
// songs). A link is only accepted from the services of MUSIC_PROVIDERS, and every address the
// pages use – the player (embed) and "Open on …" – is built here from the parts that were
// recognised, never taken over from the input. Nothing is fetched from the services on the server.
//
// A new service is one more entry in MUSIC_PROVIDERS (and its key in MusicProvider). The browser
// side has its own list of the player services for the consent (public/js/consent.js, data.js),
// and the privacy page names them (src/web/templates/privacy.html).
import { getYouTubeId } from './youtube'

export type MusicProvider = 'spotify' | 'soundcloud' | 'youtube'

export type MusicLink = {
  provider: MusicProvider
  // Address of the player (iframe), loaded only after the visitor agreed (public/js/consent.js)
  embedUrl: string
  // Address to open the music on the service itself
  openUrl: string
  // Height of the player in pixels; null = 16:9 video
  height: number | null
}

// One music service: how its links are recognised and where its player lives
type ProviderDefinition = {
  key: MusicProvider
  name: string
  // Host of the player – the Content Security Policy allows exactly these (src/web/render-template.ts)
  playerHost: string
  // Path every player address of the service starts with; the browser loads no other address
  // (PLAYER_PREFIXES → public/js/pages/radio.js)
  playerPath: string
  // Pattern of its host for links to a playlist (only linked, never embedded)
  pageHost: string
  // How the admin field rule describes its links
  hint: string
  // Something editors often get wrong with this service (added to the rule)
  note?: string
  // The player and the link to open, built from the recognised parts; null = not a link of it
  parse: (text: string) => Omit<MusicLink, 'provider'> | null
}

const SPOTIFY =
  /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|episode)\/([A-Za-z0-9]{22})(?:[/?#].*)?$/
const SPOTIFY_URI = /^spotify:(track|album|playlist|episode):([A-Za-z0-9]{22})$/
const SOUNDCLOUD =
  /^https:\/\/(?:www\.|m\.)?soundcloud\.com\/([a-z0-9_-]+)\/((?:sets\/)?[a-z0-9_-]+)\/?(?:[?#].*)?$/i
const YOUTUBE_HOST = /^https:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com|youtu\.be)\//
const YOUTUBE_PLAYLIST =
  /^https:\/\/(?:www\.|m\.|music\.)?youtube\.com\/playlist\?(?:[^#]*&)?list=([\w-]{10,64})(?:[&#].*)?$/

// Not tracks: profile pages and service pages of SoundCloud
const SOUNDCLOUD_RESERVED = new Set([
  'discover',
  'charts',
  'search',
  'stream',
  'upload',
  'you',
  'pages',
])

const spotify: ProviderDefinition = {
  key: 'spotify',
  name: 'Spotify',
  playerHost: 'https://open.spotify.com',
  playerPath: '/embed/',
  pageHost: 'open\\.spotify\\.com',
  hint: 'Spotify (open.spotify.com/track/…)',
  parse: (text) => {
    const match = SPOTIFY.exec(text) || SPOTIFY_URI.exec(text)

    if (!match) {
      return null
    }

    const [, type, id] = match

    return {
      embedUrl: `https://open.spotify.com/embed/${type}/${id}`,
      openUrl: `https://open.spotify.com/${type}/${id}`,
      height: type === 'track' || type === 'episode' ? 152 : 352,
    }
  },
}

const soundcloud: ProviderDefinition = {
  key: 'soundcloud',
  name: 'SoundCloud',
  playerHost: 'https://w.soundcloud.com',
  playerPath: '/player/',
  pageHost: '(?:www\\.|m\\.)?soundcloud\\.com',
  hint: 'SoundCloud (soundcloud.com/artist/track)',
  note: 'SoundCloud short links (on.soundcloud.com) do not work – open them and copy the full address.',
  parse: (text) => {
    const match = SOUNDCLOUD.exec(text)

    if (!match || SOUNDCLOUD_RESERVED.has(match[1].toLowerCase())) {
      return null
    }

    const page = `https://soundcloud.com/${match[1]}/${match[2]}`.toLowerCase()
    const isSet = match[2].toLowerCase().startsWith('sets/')

    return {
      embedUrl:
        'https://w.soundcloud.com/player/?url=' +
        encodeURIComponent(page) +
        '&color=%23000000&auto_play=false&hide_related=true&show_comments=false&show_user=true&visual=false',
      openUrl: page,
      height: isSet ? 300 : 166,
    }
  },
}

const youtube: ProviderDefinition = {
  key: 'youtube',
  name: 'YouTube',
  playerHost: 'https://www.youtube-nocookie.com',
  playerPath: '/embed/',
  pageHost: '(?:www\\.|m\\.|music\\.)?youtube\\.com',
  hint: 'YouTube (youtube.com/watch?v=… or youtu.be/…)',
  parse: (text) => {
    // A YouTube playlist (youtube.com/playlist?list=…): played as a video series
    const playlist = YOUTUBE_PLAYLIST.exec(text)

    if (playlist) {
      return {
        embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${playlist[1]}`,
        openUrl: `https://www.youtube.com/playlist?list=${playlist[1]}`,
        height: null,
      }
    }

    const id = YOUTUBE_HOST.test(text) ? getYouTubeId(text) : null

    return id
      ? {
          embedUrl: `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
          openUrl: `https://www.youtube.com/watch?v=${id}`,
          height: null,
        }
      : null
  },
}

// Asked in this order; the first that recognises a link wins
export const MUSIC_PROVIDERS: readonly ProviderDefinition[] = [spotify, soundcloud, youtube]

export const PROVIDER_NAMES = Object.fromEntries(
  MUSIC_PROVIDERS.map((provider) => [provider.key, provider.name]),
) as Record<MusicProvider, string>

export const PLAYER_HOSTS: readonly string[] = MUSIC_PROVIDERS.map(
  (provider) => provider.playerHost,
)

export const PLAYER_PREFIXES: readonly string[] = MUSIC_PROVIDERS.map(
  (provider) => provider.playerHost + provider.playerPath,
)

export function parseMusicLink(value: unknown): MusicLink | null {
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()

  for (const provider of MUSIC_PROVIDERS) {
    const link = provider.parse(text)

    if (link) {
      return { provider: provider.key, ...link }
    }
  }

  return null
}

const hints = MUSIC_PROVIDERS.map((provider) => provider.hint)

export const MUSIC_LINK_RULE = [
  `A link to a song on ${hints.slice(0, -1).join(', ')} or ${hints[hints.length - 1]}.`,
  ...MUSIC_PROVIDERS.map((provider) => provider.note).filter(Boolean),
].join(' ')

// Field validation for the admin: empty is allowed (required fields say so themselves)
export function validateMusicLink(value: unknown): true | string {
  return !value || parseMusicLink(value) ? true : MUSIC_LINK_RULE
}

// Playlists of the collective are only linked, never embedded: an https link to one of the
// services is enough
const PLAYLIST_HOSTS = new RegExp(
  `^https:\\/\\/(?:${MUSIC_PROVIDERS.map((provider) => provider.pageHost).join('|')})\\/[^\\s]+$`,
)

export function isPlaylistLink(value: unknown): boolean {
  return typeof value === 'string' && PLAYLIST_HOSTS.test(value.trim())
}
