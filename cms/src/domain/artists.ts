// Rules of artist profiles (src/backend/collections/Artists.ts) that need no database
import type { Artist } from '../payload-types'

// A link of an artist only as a valid https address (normalised), otherwise null
export function httpsUrl(value: string | null | undefined): string | null {
  try {
    const url = new URL((value || '').trim())

    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

// The artist's own pages: website and Instagram, https only
export function artistLinks(artist: Pick<Artist, 'website' | 'instagram'>): [string, string][] {
  return [
    ['Website', httpsUrl(artist.website)],
    ['Instagram', httpsUrl(artist.instagram)],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]))
}
