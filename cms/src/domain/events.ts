// Rules of events (src/backend/collections/Events.ts) that need no database: the label of a kind
// and where an event leads
import type { Event } from '../payload-types'

// Short name of the kind for the pages ("Party"; "Other" shows nothing); the browser gets the same
// list (src/web/browser-config.ts)
export const EVENT_KIND_LABELS: Record<Event['kind'], string> = {
  party: 'Party',
  opening: 'Exhibition opening',
  premiere: 'Video premiere',
  release: 'Release',
  drop: 'Merch drop',
  playlist: 'Playlist release',
  other: '',
}

export function eventKindLabel(kind: Event['kind'] | null | undefined): string {
  return kind ? EVENT_KIND_LABELS[kind] || '' : ''
}

// Where the event leads: its own link, otherwise its place on /events
export function eventUrl(event: Pick<Event, 'link' | 'slug'>, base: string): string {
  const link = event.link?.trim()

  if (link) {
    return link.startsWith('/') ? base + link : link
  }

  return `${base}/events#${encodeURIComponent(event.slug)}`
}
