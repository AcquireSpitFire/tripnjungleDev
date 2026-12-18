// Data of the exhibitions for all pages: loading from the API, the page format, dates.
//
// The browser scripts are ES modules: each one imports what it uses from the others
// (import … from "./data.js") and exports what the others use. The pages load them with
// <script type="module"> (src/web/templates).
//
// The data comes from the site's own API (/api/public/, src/app/api/public/), already in the
// page format the page scripts use – described in src/web/public-api.ts. The browser never sees
// a Payload document.
//
// For locked exhibitions (locked: true) the API returns neither the cover nor the gallery to
// anonymous visitors, and the files cannot be fetched. Exception visibility "link": it counts as
// locked everywhere (no links, not in slideshow and lists), but the exhibition page itself shows
// the content. Exhibitions in release "planning" are not returned by the API at all.
//
// The API is called WITHOUT cookies: a logged-in admin sees the site exactly like a visitor.
// Only the preview (?preview in the address, "Preview" button in the admin) sends the login and
// asks the API with ?preview, so the account sees what it may see in the admin (also "planning"
// and locked content). Nothing is cached in preview.

// Everything this site keeps in the visitor's browser (see the privacy policy, section 4)
export const STORAGE_KEYS = {
  exhibitionCache: "tj:exhibition:v3:", // + id, sessionStorage, a few minutes (v3: cover from the gallery)
  youtubeConsent: "tj:consent:youtube", // localStorage, consent.js
  spotifyConsent: "tj:consent:spotify", // localStorage, consent.js
  soundcloudConsent: "tj:consent:soundcloud", // localStorage, consent.js
  cart: "tj:cart:v1", // localStorage, cart-store.js
  cartCountry: "tj:cart:country", // localStorage, cart.js
};

const API_PATH = "/api/public/exhibitions";
const EVENTS_API_PATH = "/api/public/events";
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes
export const SIZE_ORDER = ["thumb", "medium", "large"];

let exhibitionsCache = null; // all exhibitions, once loaded

export const PREVIEW = new URLSearchParams(window.location.search).has("preview");

export function getExhibitionLink(exhibition) {
  return "/exhibition/" + encodeURIComponent(exhibition.id);
}

// Only explicitly public exhibitions (locked: false) are open.
// If the field is missing, the exhibition counts as locked.
export function isLocked(exhibition) {
  return exhibition?.locked !== false;
}

// May the exhibition page show the content? Public or "with link"
export function canView(exhibition) {
  return !isLocked(exhibition) || exhibition?.visibility === "link";
}

// Announced without a fixed date
function isComingSoon(exhibition) {
  return exhibition?.release === "comingSoon";
}

// YouTube ID from a URL (watch, youtu.be, embed, shorts, live) or a bare ID
export function getYouTubeId(value) {
  if (!value) {
    return null;
  }

  const text = String(value).trim();

  if (/^[\w-]{11}$/.test(text)) {
    return text;
  }

  const match =
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(
      text,
    );

  return match ? match[1] : null;
}

// ---------- Dates ----------

// The date of an exhibition (ISO string from the API) → Date at local midnight, null if missing
function parseDate(exhibition) {
  const value = exhibition?.date;

  if (!value) {
    return null;
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    console.warn("Invalid date for “" + exhibition.id + "”:", value);
    return null;
  }

  date.setHours(0, 0, 0, 0);

  return date;
}

export function getToday() {
  const today = new Date();

  today.setHours(0, 0, 0, 0);

  return today;
}

// Still to come (today or later) or announced as "Coming soon"
export function isUpcoming(exhibition, today = getToday()) {
  if (isComingSoon(exhibition)) {
    return true;
  }

  const date = parseDate(exhibition);

  return !!date && date >= today;
}

// Already took place
export function isPast(exhibition, today = getToday()) {
  const date = parseDate(exhibition);

  return !!date && date < today;
}

// Earliest date first; "Coming soon" always comes after all exhibitions with a date.
// Exhibitions on the same day keep the order of the API.
export function compareByDate(a, b) {
  const soonA = isComingSoon(a);
  const soonB = isComingSoon(b);

  if (soonA || soonB) {
    return Number(soonA) - Number(soonB);
  }

  return parseDate(a) - parseDate(b);
}

// "24 December 2026", or "Coming soon"
export function formatExhibitionDate(exhibition) {
  if (isComingSoon(exhibition)) {
    return "Coming soon";
  }

  const date = parseDate(exhibition);

  return date
    ? date.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })
    : "";
}

// ---------- Loading ----------

// Only allow simple ids
export function isValidId(id) {
  return /^[a-z0-9-]+$/i.test(id || "");
}

// The answer of /api/public/…, or null when there is no such thing (404)
async function fetchJson(path) {
  const response = await fetch(
    PREVIEW ? path + (path.includes("?") ? "&" : "?") + "preview" : path,
    PREVIEW ? { credentials: "same-origin", cache: "no-store" } : { credentials: "omit" },
  );

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error("HTTP " + response.status);
  }

  return response.json();
}

// Short-term cache in sessionStorage: intro.js stores the exhibition while the video plays,
// exhibition.js then renders it without waiting
function readCachedExhibition(id) {
  if (PREVIEW) {
    return null;
  }

  try {
    const raw = sessionStorage.getItem(STORAGE_KEYS.exhibitionCache + id);
    const entry = raw && JSON.parse(raw);

    if (entry && Date.now() - entry.time < CACHE_TTL) {
      return entry.data;
    }
  } catch (error) {
    // sessionStorage not available (private mode etc.) – just go without the cache
  }

  return null;
}

function cacheExhibition(exhibition) {
  if (PREVIEW) {
    return;
  }

  try {
    sessionStorage.setItem(
      STORAGE_KEYS.exhibitionCache + exhibition.id,
      JSON.stringify({ time: Date.now(), data: exhibition }),
    );
  } catch (error) {
    // full or not available – ignore
  }
}

// A single exhibition by its id (= slug), from the short-term cache first
export async function loadExhibition(id) {
  if (!isValidId(id)) {
    throw new Error("Invalid id: " + id);
  }

  const cached = readCachedExhibition(id);

  if (cached) {
    return cached;
  }

  const result = await fetchJson(API_PATH + "/" + encodeURIComponent(id));

  if (!result) {
    throw new Error("Not found: " + id);
  }

  const { exhibition } = result;

  cacheExhibition(exhibition);

  return exhibition;
}

// All exhibitions, sorted by date
export async function loadExhibitions() {
  if (exhibitionsCache) {
    return exhibitionsCache;
  }

  exhibitionsCache = (await fetchJson(API_PATH)).exhibitions;

  return exhibitionsCache;
}

// One exhibition: from the cache, otherwise load it on its own
export async function getExhibition(id) {
  const cached = exhibitionsCache?.find((exhibition) => exhibition.id === id);

  return cached || loadExhibition(id);
}

// ---------- Events (parties, openings, premieres, releases, drops) ----------

// "2026-12-24" of a local date
function toDayString(date) {
  return (
    date.getFullYear() +
    "-" +
    String(date.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(date.getDate()).padStart(2, "0")
  );
}

// Published events still to come or still running on the visitor's day, earliest first
export async function loadUpcomingEvents() {
  const result = await fetchJson(EVENTS_API_PATH + "?from=" + toDayString(getToday()));

  return result.events;
}
