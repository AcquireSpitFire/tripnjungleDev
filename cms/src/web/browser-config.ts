// Values the browser modules need from the rules of the server. Every page carries them as JSON
// (partials/scripts.html → public/js/config.js), so they are written down only once: a new music
// service or another quantity limit reaches the browser without touching public/js.
import { EVENT_KIND_LABELS } from '../domain/events'
import { PLAYER_PREFIXES } from '../domain/music-links'
import { MAX_QUANTITY } from '../domain/shop/offers'
import { jsonForScript, trustedHtml, type SafeHtml } from '../shared/html'
import { SITE_NAME } from '../shared/site-identity'

export const BROWSER_CONFIG = {
  // Page titles set in the browser ("<exhibition> – Tripnjungle")
  siteName: SITE_NAME,
  // Copies of one print per order (cart, print dialog)
  maxQuantity: MAX_QUANTITY,
  // Label of an event's kind (archive, events)
  eventKinds: EVENT_KIND_LABELS,
  // The only player addresses the radio loads
  playerPrefixes: PLAYER_PREFIXES,
}

// Content of <script type="application/json" id="site_config">: JSON that cannot end the element
export function browserConfigJson(): SafeHtml {
  return trustedHtml(jsonForScript(BROWSER_CONFIG))
}
