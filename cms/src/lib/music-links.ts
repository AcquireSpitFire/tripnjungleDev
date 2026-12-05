// Links to music on Spotify, SoundCloud and YouTube (radio: song of the month and its reference
// songs). A link is only accepted from these three services, and every address the pages use –
// the player (embed) and "Open on …" – is built here from the parts that were recognised, never
// taken over from the input. Nothing is fetched from the services on the server.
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

export const PROVIDER_NAMES: Record<MusicProvider, string> = {
  spotify: 'Spotify',
  soundcloud: 'SoundCloud',
  youtube: 'YouTube',
}

// Hosts of the players – the Content Security Policy allows exactly these (src/lib/render-template.ts)
export const PLAYER_HOSTS = [
  'https://open.spotify.com',
  'https://w.soundcloud.com',
  'https://www.youtube-nocookie.com',
] as const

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

export function parseMusicLink(value: unknown): MusicLink | null {
  if (typeof value !== 'string') {
    return null
  }

  const text = value.trim()
  const spotify = SPOTIFY.exec(text) || SPOTIFY_URI.exec(text)

  if (spotify) {
    const [, type, id] = spotify

    return {
      provider: 'spotify',
      embedUrl: `https://open.spotify.com/embed/${type}/${id}`,
      openUrl: `https://open.spotify.com/${type}/${id}`,
      height: type === 'track' || type === 'episode' ? 152 : 352,
    }
  }

  const soundcloud = SOUNDCLOUD.exec(text)

  if (soundcloud && !SOUNDCLOUD_RESERVED.has(soundcloud[1].toLowerCase())) {
    const page = `https://soundcloud.com/${soundcloud[1]}/${soundcloud[2]}`.toLowerCase()
    const isSet = soundcloud[2].toLowerCase().startsWith('sets/')

    return {
      provider: 'soundcloud',
      embedUrl:
        'https://w.soundcloud.com/player/?url=' +
        encodeURIComponent(page) +
        '&color=%23000000&auto_play=false&hide_related=true&show_comments=false&show_user=true&visual=false',
      openUrl: page,
      height: isSet ? 300 : 166,
    }
  }

  // A YouTube playlist (youtube.com/playlist?list=…): played as a video series
  const youtubePlaylist = YOUTUBE_PLAYLIST.exec(text)

  if (youtubePlaylist) {
    return {
      provider: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/videoseries?list=${youtubePlaylist[1]}`,
      openUrl: `https://www.youtube.com/playlist?list=${youtubePlaylist[1]}`,
      height: null,
    }
  }

  const youtubeId = YOUTUBE_HOST.test(text) ? getYouTubeId(text) : null

  if (youtubeId) {
    return {
      provider: 'youtube',
      embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}?rel=0`,
      openUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
      height: null,
    }
  }

  return null
}

export const MUSIC_LINK_RULE =
  'A link to a song on Spotify (open.spotify.com/track/…), SoundCloud (soundcloud.com/artist/track) or YouTube (youtube.com/watch?v=… or youtu.be/…). SoundCloud short links (on.soundcloud.com) do not work – open them and copy the full address.'

// Field validation for the admin: empty is allowed (required fields say so themselves)
export function validateMusicLink(value: unknown): true | string {
  return !value || parseMusicLink(value) ? true : MUSIC_LINK_RULE
}

// Playlists of the collective are only linked, never embedded: an https link to one of the three
// services is enough
const PLAYLIST_HOSTS =
  /^https:\/\/(?:open\.spotify\.com|(?:www\.|m\.)?soundcloud\.com|(?:www\.|m\.|music\.)?youtube\.com)\/[^\s]+$/

export function isPlaylistLink(value: unknown): boolean {
  return typeof value === 'string' && PLAYLIST_HOSTS.test(value.trim())
}
