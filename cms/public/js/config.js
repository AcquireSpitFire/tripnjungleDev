// Values the server gives every page (src/web/browser-config.ts), so the rules they come from are
// written down only once: <script type="application/json" id="site_config"> in
// src/web/templates/partials/scripts.html.

const config = JSON.parse(document.getElementById("site_config")?.textContent || "{}");

export const SITE_NAME = config.siteName || "";
// Copies of one print per order
export const MAX_QUANTITY = config.maxQuantity || 1;
// Label of an event's kind ("party" → "Party")
export const EVENT_KINDS = config.eventKinds || {};
// The only player addresses the radio loads
export const PLAYER_PREFIXES = config.playerPrefixes || [];
