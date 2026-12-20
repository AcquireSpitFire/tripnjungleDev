# Architecture

How Tripnjungle is built, for everyone who works on the code. Running and operating the site:
[OPERATIONS.md](OPERATIONS.md). How to work on it safely: [CONTRIBUTING.md](CONTRIBUTING.md).

Paths like `src/…`, `scripts/…` or `public/…` are inside `cms/`, the app; the documents are in `docs/`.

## In one paragraph

One Next.js app (`cms/`) contains everything: **Payload CMS** (admin at `/admin`, REST API at `/api`,
SQLite database, uploads on disk) and the **public website**. The public pages are plain HTML templates
(`src/web/templates/`) that route handlers (`src/app/**/route.ts`) fill with meta data on the server; small
browser modules (`public/js/`) then load the exhibitions from the site's own API (`/api/public/`) and
build slideshows, galleries and the shop. There is no React on the public pages. Payments go through
Stripe Checkout, e-mails through SMTP. Production runs on Railway with one persistent volume for the
database and the media.

The admin side (`src/backend/`: Payload config, collections, access, hooks) and the visitor side
(`src/web/`, `public/`) do not know each other (apart from `getPayloadClient()`): both use the rules
in `src/domain/` and the queries
in `src/services/`, and `src/app/` wires them together (→ [Layers](#layers)). Things that come in
kinds are lists you add an entry to (→ [Extension points](#extension-points)).

## Request flow

```mermaid
flowchart LR
  B["Browser"] --> P["src/proxy.ts<br/>rate limits"]
  P --> R["Route handler<br/>src/app/**/route.ts"]
  R --> T["renderTemplate<br/>src/web/templates + partials"]
  T --> H["HTML page<br/>title, meta, JSON-LD, nav"]
  H --> JS["public/js/**/*.js<br/>ES modules"]
  JS -->|"fetch, no cookies"| API["/api/public/…<br/>page format, as a visitor"]
  JS -->|"img"| F["/api/media/file/…<br/>or /media-wm/… (watermarked)"]
  JS -->|"forms"| S["/shop/* routes"]
  P --> A["/admin<br/>Payload admin (React)"]
```

- **Every request** first passes `src/proxy.ts` (only POSTs to login, password and shop endpoints are
  counted; everything else passes straight through).
- **Pages**: a route handler loads what visitors may see (`src/services/`, always as an anonymous
  visitor), gets the HTML blocks and JSON-LD from `src/web/` (larger pages from `src/web/pages/`,
  built with ``html`…` `` that escapes every value), renders the template with `renderTemplate`
  (`{{ }}` escaped, `{{{ }}}` raw HTML built by the server, `{{> head}}` / `{{> nav}}` /
  `{{> footer}}` / `{{> scripts}}` partials) and answers with a strict Content Security Policy
  (`htmlResponse`). Routes of a section use `sectionRoute` (404 while it is switched off).
- **Data in the browser**: `public/js/data.js` calls the site's own API `/api/public/exhibitions`,
  `/api/public/exhibitions/<slug>` and `/api/public/events?from=<day>` (`src/app/api/public/`)
  **without cookies**. It answers in the page format of `src/web/public-api.ts`, never with Payload
  documents, so the browser does not depend on the admin's data model, and it loads as an anonymous
  visitor: the site looks the same for a logged-in admin. Only the preview (`?preview`) sends the
  login, and only then does the API use it.
- **Admin**: Payload's own React admin; its look on phones and desktops in
  `src/app/(payload)/custom.scss`, our additions are in `src/backend/admin/` (registered in
  `src/app/(payload)/admin/importMap.js`, generated with `npm run generate:importmap`).

## Data model

```mermaid
erDiagram
  EXHIBITIONS ||--o{ GALLERY_ROW : "gallery (array)"
  GALLERY_ROW }o--|| MEDIA : file
  GALLERY_ROW ||--o{ PRINT : "prints (array)"
  EXHIBITIONS }o--o{ MEDIA : "posters, watermark"
  EXHIBITIONS }o--o{ ARTISTS : credits
  EXHIBITIONS }o--o{ USERS : editors
  EVENTS }o--o{ MEDIA : posters
  EVENTS }o--o| EXHIBITIONS : "belongs to"
  SONG_PICKS }o--o| MEDIA : image
  SONG_PICKS ||--o{ REFERENCE_SONG : "references (array)"
  ARTISTS }o--o| MEDIA : portrait
  USERS }o--o| ARTISTS : "artist profile"
  ORDERS ||--o{ ORDER_ITEM : "items (snapshot)"
  ORDER_ITEM }o--|| PRINT : "printId (text)"
  PRICE_REQUESTS }o--|| PRINT : "printId (text)"
  SITE ||--o{ SHIPPING_ZONE : "shippingZones"
```

| Collection / global | File | What it holds |
| --- | --- | --- |
| Exhibitions | `src/backend/collections/Exhibitions.ts` (+ `exhibitions/`) | title, dates, release, visibility, posters, gallery rows (one ticked as **cover**, `src/domain/cover.ts`) with **prints** |
| Events | `src/backend/collections/Events.ts` | parties, openings, premieres, releases, drops: date, posters, link, status *planning / published* |
| Songs of the month | `src/backend/collections/SongPicks.ts` | radio: month, song, listen links (Spotify, SoundCloud, YouTube), image, text, reference songs, status |
| Media | `src/backend/collections/Media.ts` (+ `media/`) | uploads with three WebP sizes; `locked`, `forSale`, `watermarkKey` are set by the server |
| Artists | `src/backend/collections/Artists.ts` | profile pages `/artist/<id>` |
| Accounts (users) | `src/backend/collections/Users.ts` | roles, sections, contributor terms proof |
| Orders | `src/backend/collections/Orders.ts` | snapshot of a purchase; created only by the server |
| Price requests | `src/backend/collections/PriceRequests.ts` | "Request price" forms |
| Site settings | `src/backend/globals/Site.ts` (+ `site/` one file per tab) | about, sections (menu, start page tiles), legal notice, privacy, shop, contributor terms, QR labels |
| Radio settings | `src/backend/globals/RadioSettings.ts` | intro of /radio, playlists (previewed with a player); editable by radio managers (not only admins) |

Music of other services is only stored as **links** (`src/domain/music-links.ts`): the page builds the
player addresses itself from what it recognised, and `public/js/pages/radio.js` loads a player only after the
visitor agreed to that service (`public/js/consent.js`, one decision per service). The Content Security
Policy allows exactly these player hosts.

Prints are not a collection of their own: they live in the gallery row of the photo, so a print can
never point to a photo that is not in the exhibition. Orders keep a full **snapshot** (names, prices,
address), so later changes to an exhibition never change a sold order.

## Roles and access

All access decisions start in `src/backend/access/roles.ts`.

| Role | May |
| --- | --- |
| admin | everything, also accounts, Site settings, deleting orders |
| manager | the sections given to the account: *Exhibitions* (all exhibitions, prints, prices, publishing) and/or *Shop* (orders, price requests) |
| artist | own profile and exhibitions crediting it; new exhibitions start in *planning* and *locked* |
| editor | content of the exhibitions listing the account as editor (not publishing, not prints) |

Field access (`access: { read, create, update }`) protects single fields; values only the server may
write use `serverOnly` / `hiddenServerOnly` from `src/backend/fields/server-only.ts`. Visitors (no login) are
limited by the collection read access – e.g. Media: only `locked: false`, never the list `/api/media`.

## Visibility and the media lock

```mermaid
flowchart TD
  E["Exhibition saved"] --> D["deriveVisibility<br/>release + visibility → locked flag"]
  D --> S["syncMediaAfterChange"]
  S --> L["src/backend/media-lock/sync.ts<br/>syncMediaLocks"]
  L -->|"public poster, open content or portrait"| U["media.locked = false"]
  L -->|"used nowhere public"| K["media.locked = true"]
  L -->|"offered print"| W["media.forSale = true + watermarkKey"]
```

- **release**: *scheduled* (with date), *coming soon*, *planning* (invisible for visitors).
- **visibility**: *locked* (poster and details only), *locked with link* (content only at its own
  address; the address is not secret), *public*.
- A medium is public as soon as **any** exhibition (or artist portrait, poster of a published event,
  image of a published song of the month, teaser image of a shown section) makes it public; the state
  is recomputed from all of them on every change (`syncMediaLocks`), so it can never drift.
- Artists and editors may only **add** media that are public already or their own uploads
  (`assertMediaMayBeAdded`) – otherwise they could publish somebody else's locked photo.

## Shop

```mermaid
sequenceDiagram
  participant V as Visitor (browser)
  participant S as /shop/* (server)
  participant DB as Orders
  participant ST as Stripe
  V->>S: GET /shop/offers?exhibition=… (prices, copies left)
  V->>V: cart in localStorage (cart-store.js)
  V->>S: POST /shop/quote (prices always from the server)
  V->>S: POST /shop/checkout
  S->>DB: order "pending", holds the copies 35 min (stock lock, max 2 per connection)
  S->>ST: Checkout Session (30 min)
  S-->>V: redirect to Stripe
  ST-->>S: POST /shop/webhook (signed): paid / async / expired
  S->>DB: "paid" (+ e-mails) / "cancelled"
  V->>S: back without paying → /cart?released=… → POST /shop/checkout/release
```

- Rules (`src/domain/shop/`, no database, unit tested): `offers.ts` (which prints are offered,
  the cart's items, copies left), `pricing.ts` (shipping zone, shipping cost, VAT, money),
  `quote.ts` (`priceQuote`: the whole quote of a cart from given offers and stock),
  `countries.ts`, `order-status.ts`.
- Code with database, payment or mail (`src/services/shop/`): `catalog.ts` (loads the offers),
  `checkout.ts` (quote, holds, opens the payment), `stock.ts` (copies taken by holding orders,
  stock lock), `hold.ts` (per-connection limit, release), `webhook.ts` (one handler per kind of
  payment event), `emails.ts` (sends the shop's e-mails), `legal.ts` (terms and withdrawal texts),
  `withdrawal.ts`, `settings.ts` (Site settings → shop, status checklist);
  `src/web/shop-post.ts` (`shopPost`: origin + JSON checks of every form route).
- Payment (`src/services/shop/payment/`): `provider.ts` is the port – what the shop needs from a
  payment service (`PaymentProvider`: open and close a checkout, read a signed event as a
  `PaymentEvent`, configuration checks). `stripe.ts` is the one adapter, `stripe-checkout.ts` the
  parameters of the Stripe Checkout Session (unit tested). Only these files know Stripe; another
  provider is one more adapter returned by `paymentProvider()`.
- E-mails (`src/services/shop/mail/`): `messages.ts` builds each e-mail (recipient, subject, text)
  from the order and the shop settings without Payload, `mailer.ts` adds the HTML layout and sends.
  `tests/unit/emails.test.ts` pins every e-mail (golden master).
- The browser only ever sends **which** print and how many; names, prices and stock come from the server.
- The shop opens only when it is switched on **and** Stripe, e-mail and a shipping zone are configured.

## Watermark

Photos with an offered print (`forSale`) are shown to visitors only as watermarked copies:
`watermarkedUrlsForVisitors` (Media `afterRead`) rewrites every URL to `/media-wm/<id>-<key>-<size>.webp`;
`src/app/media-wm/[file]/route.ts` makes the file on the first request with sharp
(`src/services/watermark.ts`) and the plain files answer 404 to visitors. The key changes with the watermark
image and settings, so a change gives new file names. `watermarkSourceId` (`src/domain/watermark.ts`)
decides the image for the key and for the file – one rule in one place.

## Browser scripts

ES modules without a build step, loaded with `<script type="module">`: each file imports what it
uses from the others (`import … from "./data.js"`) and exports what the others use. Only the entry
modules have effects when they load; the others just provide functions:

- `site.js` on every page (`src/web/templates/partials/scripts.html`): menu (`nav.js`) and the
  number of prints in the cart (`cart-store.js`).
- one entry per page in `public/js/pages/`, loaded by its template: `exhibition.js`, `photo.js`,
  `events.js`, `exhibitions.js`, `radio.js`, `cart.js`, `intro.js`, `privacy.js`,
  `withdrawal-form.js` (the start page needs only `intro.js` and `radio.js`: it is built on the
  server, `src/web/hub.ts`).
- `config.js`: values from the rules of the server (site name, copies per order, event kinds,
  player addresses), written into every page as JSON by `src/web/browser-config.ts` – the browser
  keeps no copy of them.
- shared modules in `public/js/`: `data.js` (API, page format, dates), `elements.js` (images, posters),
  `consent.js`, `cart-store.js`, `shop.js` (prints, cart buttons), `slideshow.js`, `viewer.js`.

The pages link them as `/js/v-<deploy>/…`, so the relative imports always load the files of the same
deploy. `/exhibitions` loads both `exhibitions.js` (cards) and `events.js` (archive view); each one
only runs for its `<body data-page>`.

## Styles

`public/css/` holds one file per area (`base.css`, `home.css`, `slideshow.css`, `exhibition.css`,
`intro.css`, `lists.css`, `phone.css`, `consent.css`, `legal.css`, `pages.css`, `shop.css`,
`radio.css`). Every page links all of them in this order (`src/web/templates/partials/head.html`);
a later file may override an earlier one, so a new file goes where its rules belong in that order
and into the list at the top of `base.css`. `phone.css` holds what differs on narrow screens for
the files before it.

## Layers

`src/` is split into layers. Each one has one job and may only use the layers below it, so the
rules of the site never depend on how a page looks, and the pages never reach into the admin:

```mermaid
flowchart TD
  APP["app/<br/>Next.js routes: thin entry points"] --> WEB
  APP --> BACKEND
  WEB["web/<br/>pages for visitors: templates, HTML, SEO"] --> SERVICES
  BACKEND["backend/<br/>the Payload CMS: config, collections, access, admin"] --> SERVICES
  SERVICES["services/<br/>database, Stripe, e-mail, files"] --> DOMAIN
  DOMAIN["domain/<br/>the rules, pure functions"] --> SHARED
  SHARED["shared/<br/>helpers: escaping, text, slugs, dates, HTTP"]
```

| Layer | Holds | May import |
| --- | --- | --- |
| `shared/` | helpers without any knowledge of the site's content | – |
| `domain/` | the rules: visibility, cover, sections, image sizes, music links, song months, countries | `shared` |
| `services/` | reading and writing through Payload, Stripe, SMTP and the file system (gets `payload` passed in) | `shared`, `domain` |
| `backend/` | everything Payload needs: `payload.config.ts`, collections, globals, access, fields, endpoints, admin components, migrations | `shared`, `domain`, `services` |
| `web/` | what visitors get from the server: template engine and templates, page values, menu, start page, radio, SEO | `shared`, `domain`, `services`, and `backend/payload-client.ts` |
| `app/` | route handlers (`route.ts`) that wire the layers together | everything |

`src/payload-types.ts` (generated) is the data contract every layer may import types from.
`tests/unit/architecture.test.ts` checks these rules on every `npm test`: an import the other way
round fails the test. `shared/` and `domain/` must not import `payload`, `fs`, `sharp`, `stripe` …
at runtime – they stay pure and are unit tested without a database.

Where does new code go? Ask what it needs: only its arguments → `domain/` (or `shared/` if it knows
nothing about the site); the database or another service → `services/`; Payload's configuration or
hooks → `backend/`; HTML or a `Response` → `web/`.

## Extension points

Things that come in kinds are lists of entries, so a new kind is one more entry – the code that
uses the list stays as it is:

| List | File | One entry per … |
| --- | --- | --- |
| `MEDIA_LOCK_SOURCES` | `src/backend/media-lock/sources.ts` | place that makes a medium public (exhibitions, artists, events, songs, section teasers) |
| `SITEMAP_SOURCES` | `src/services/sitemap.ts` | kind of page in `/sitemap.xml` |
| `COMING_UP_SOURCES` + `PRIORITY` | `src/services/coming-up.ts`, `src/domain/coming-up.ts` | kind of announcement on the start page, and how important it is |
| `MUSIC_PROVIDERS` | `src/domain/music-links.ts` | music service (link recognition, player, CSP host, the players the browser may load, admin hint) |
| `SECTIONS` | `src/domain/sections.ts` | section of the website (menu, tile, sitemap) |
| `HANDLERS` | `src/services/shop/webhook.ts` | kind of payment event (paid, awaiting payment, failed, expired) |
| `PaymentProvider` | `src/services/shop/payment/provider.ts` | payment service (Stripe today) |

## Folder map

```
.claude/                     instructions for AI assistants: CLAUDE.md, rules/, skills/, agents/
AGENTS.md                    only points other assistants to .claude/
docs/                        documentation (this file, CONTRIBUTING, OPERATIONS, CHANGELOG)
cms/
  src/
    app/                     route handlers: pages (/, /exhibition/…, /cart …), /shop/*, sitemap, robots
    app/api/public/          the data of the pages for the browser (exhibitions, events)
    app/(payload)/           Payload admin and REST API (generated)
    web/                     templates/ (+ partials/), pages/ (artist, exhibition, photo),
                             render-template, page values, static pages,
                             section-pages (menu), hub (start page HTML), radio, seo (JSON-LD),
                             image-html, text-html, shop-post (form routes), client-address,
                             public-api (page format of /api/public/), browser-config
    services/                site-settings, public-exhibitions, events, radio, coming-up, watermark,
                             shop/ (catalog, checkout, hold, stock, webhook, emails, legal,
                             withdrawal, settings, order-note, payment/, mail/)
    domain/                  visibility, cover, sections, exhibitions, events, coming-up (start
                             page), media-sizes, media-url, watermark, music-links, youtube,
                             short-link, song-months, shop/ (offers, pricing, quote, countries,
                             order-status)
    shared/                  html (escaping), text, text-format, slug, site-identity, http, dates
    backend/
      payload.config.ts      Payload configuration (@payload-config)
      access/roles.ts        roles, sections, access helpers
      collections/           Exhibitions, Events, SongPicks, Media, Artists, Users, Orders, PriceRequests (+ hooks/access)
      globals/Site.ts, site/ Site settings, one file per tab; RadioSettings
      fields/                shared field definitions
      endpoints/             custom Payload endpoints (QR, shop status, contributor terms)
      admin/                 admin React components (QR codes, shop status, contributor terms)
      migrations/            database migrations for production (generated)
      payload-client.ts      the Payload instance for routes and pages
      media-lock/            public / locked / for sale of every medium (sync, sale, upload guard)
      audit.ts, contributor-terms.ts, query-limits.ts, qr.ts
    assets/                  the default watermark
    payload-types.ts         generated types of all collections and globals
    proxy.ts                 rate limits (Next.js proxy = middleware)
  public/                    css/, js/, favicon, OG image
  data/                      local data, ignored by git: tripnjungle.db, media/, backups/ (data/README.md)
  scripts/                   check-access.ts (+ access/), check-pages.ts (+ pages/), maintenance scripts
  tests/unit/                unit tests (node:test), including the layer rules
```

## Where do I change what?

| I want to … | Look at |
| --- | --- |
| change a page's text or layout | `src/web/templates/<page>.html`, `public/css/<area>.css` (list in `public/css/base.css`) |
| change what the start page shows (poster, Coming up, tiles, priority of announcements) | `src/domain/coming-up.ts` (`PRIORITY`, `chooseAnnouncements`), `src/services/coming-up.ts` (sources), `src/web/hub.ts` (HTML), `src/app/route.ts`, `src/web/templates/index.html` |
| change header/footer on all pages | `src/web/templates/partials/` |
| add a section or change the menu | `src/domain/sections.ts`, Site settings → Sections, [CONTRIBUTING.md → Add a section](CONTRIBUTING.md#add-a-section) |
| add a field to exhibitions | `src/backend/collections/Exhibitions.ts`, then `npm run generate:types` and a migration |
| change who may do what | `src/backend/access/roles.ts` and the `access` of the collection; add a check in `scripts/access/` |
| change the shop's prices, holds, e-mails | `src/domain/shop/` (rules: offers, prices, quote), `src/services/shop/` (holds, e-mails in `mail/`, payment in `payment/`) |
| change the legal texts' defaults | `src/services/shop/legal.ts`, `src/backend/contributor-terms.ts`, `src/web/templates/imprint.html`, `privacy.html` |
| change what the browser gets about an exhibition or event | `src/web/public-api.ts` (page format), `src/app/api/public/`, then `public/js/data.js` |
| change SEO data (titles, JSON-LD, sitemap) | the page's route in `src/app/`, `src/web/seo.ts`, `src/web/page.ts`, `src/services/sitemap.ts` |
| change rate limits | `src/proxy.ts` |
| change the slideshow or the fullscreen view | `public/js/slideshow.js`, `public/js/viewer.js` |
