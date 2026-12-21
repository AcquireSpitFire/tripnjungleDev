import type { GlobalConfig } from 'payload'

import { canManageRadio } from '../access/roles'
import { isPlaylistLink } from '../../domain/music-links'

// Radio settings: the intro of /radio and the playlists of the collective (only linked, never
// embedded). Its own global, not a tab of Site settings, so managers with the section "Radio"
// can change it. The pages read it on the server.

const PLAYLIST_RULE =
  'An https link to open.spotify.com, soundcloud.com or youtube.com (e.g. a playlist).'

const playlistField = (name: string, label: string, placeholder: string) => ({
  name,
  label,
  type: 'text' as const,
  admin: { placeholder, width: '33%' },
  validate: (value: unknown) => (!value || isPlaylistLink(value) ? true : PLAYLIST_RULE),
})

export const RadioSettings: GlobalConfig = {
  slug: 'radio-settings',
  label: 'Radio settings',
  access: {
    read: ({ req }) => canManageRadio(req.user),
    update: ({ req }) => canManageRadio(req.user),
  },
  admin: {
    hidden: ({ user }) => !canManageRadio(user),
    description:
      'Intro and playlists of the radio page (/radio). The page itself is switched on in Site settings → Sections.',
  },
  fields: [
    {
      name: 'intro',
      label: 'Intro',
      type: 'textarea',
      admin: {
        rows: 4,
        description: 'A few words at the top of /radio. Blank line = new paragraph.',
      },
    },
    {
      type: 'row',
      fields: [
        playlistField(
          'playlistSpotify',
          'Playlist on Spotify',
          'https://open.spotify.com/playlist/…',
        ),
        playlistField(
          'playlistSoundcloud',
          'Playlist on SoundCloud',
          'https://soundcloud.com/…/sets/…',
        ),
        playlistField(
          'playlistYoutube',
          'Playlist on YouTube',
          'https://www.youtube.com/playlist?list=…',
        ),
      ],
    },
  ],
}
