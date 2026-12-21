# Changelog

What changed in each release and what to do when updating a running site. Before every update:
**download a backup of `tripnjungle.db` and `media/`** from the volume (see OPERATIONS.md → Hosting). Railway
runs the database migrations automatically when the new version starts (`npm start`).

## Unreleased – code structure (Clean Code / SOLID)

The code was reorganised so that it is easier to follow and to extend; **visitors and the admin see
the same site**. Every step was checked against snapshots of all pages, JSON answers and e-mails;
the browser phases (08, 09) also in a browser (the page after its scripts ran, and the computed
styles at desktop and phone width).
Each phase is one branch `claude/refactor-NN-<topic>`, merged with a merge commit, one commit per
change – `git log --first-parent` shows the phases, the merged branch the steps.

| Phase | What changed |
| --- | --- |
| 00 Safety net | unit tests (`tests/unit/`), page snapshots (`npm run test:pages`) |
| 01 Shared helpers | one helper instead of copies (server address, JSON answers, slugs, text, media) |
| 02 Layers | `src/` split into `shared/`, `domain/`, `services/`, `backend/`, `web/`, `app/`; a unit test keeps the import rules |
| 03 Rules in `domain/` | prices and quotes of the shop, events, exhibitions, coming up, watermark as pure functions |
| 04 Extension points | media lock, sitemap, “Coming up” and music services are lists of entries (ARCHITECTURE.md → Extension points) |
| 05 Sections | a section's routes, sitemap and start page entries follow `SECTIONS` |
| 06 View layer | ``html`…` `` escapes by itself; pages built in `src/web/pages/`, routes only wire |
| 07 Shop | payment behind `PaymentProvider` (Stripe is one adapter), one handler per payment event, e-mails built apart from sending |
| 08 Browser | ES modules with one entry module per page (`public/js/pages/`), values from the server (`config.js`), styles per area (`public/css/`) |
| 09 Own API | the pages load from `/api/public/` in their own page format instead of Payload's REST documents |
| 11 Repository | documents in `docs/`, instructions for AI assistants in `.claude/`, local data in `cms/data/` |

### What is different on a running site

- CSS and JS are linked as `/css/v-<deploy>/…` and `/js/v-<deploy>/…` (was `?v=<deploy>`); the old
  addresses without a version still work.
- The pages load their data from `/api/public/exhibitions`, `/api/public/exhibitions/<slug>` and
  `/api/public/events`. Payload's REST API (`/api/exhibitions`, `/api/events`) is unchanged for
  anyone who uses it, but `robots.txt` now opens `/api/public/` for search engines instead.
- An unknown exhibition is a 404 of the data API (before an empty list); the page shows the same.

### Updating

On the server nothing to do: no new settings, no database migration (`DATABASE_URI` and
`MEDIA_DIR` point at the volume as before).

Locally, the defaults moved to `cms/data/` (`data/tripnjungle.db`, `data/media/`, backups in
`data/backups/`). An existing `.env` with `DATABASE_URI=file:./tripnjungle.db` and `MEDIA_DIR=media`
keeps working. To tidy up, stop `npm run dev`, then in `cms/`:

```
mkdir -p data/backups
mv tripnjungle.db data/
mv media data/
mv tripnjungle.before-repair-*.db data/backups/   # if there are any, also other backups
```

and set `DATABASE_URI=file:./data/tripnjungle.db` and `MEDIA_DIR=data/media` in `.env` (or delete
both lines: these are now the defaults).

## Release 4.3 – in progress

### Exhibitions

- The **cover** only stands for the exhibition on the other pages (Exhibitions list, preview when
  shared). In the exhibition itself it has no special role anymore: on phones the large cover image
  at the top is gone – it was shown a second time in the gallery right below. The page now starts
  with the text, followed by all images and videos in the order of the admin; the cover is one of
  them, at its place. Desktop is unchanged (slideshow, text, gallery).
- The notice in front of the intro video uses the poster as background, no longer the cover.

### Header

- The header starts with **Tripnjungle**, linked to the start page, on every page, also on the
  start page itself.
- In an exhibition, **“‹ Back to overview”** is right below it and leads to the list of exhibitions
  (`/exhibitions`) instead of the start page. Both links stay visible while scrolling.

### Updating to 4.3

- No database changes so far.

## Release 4.2 – the hub: sections, events, radio

### Start page and sections

- The start page is the **hub** of the collective: the poster of what comes next, the **song of the
  month**, **Coming up** (exhibitions and events by date, a swipeable row on phones) and **Explore**
  (one tile per section). The slideshow of the start page is gone.
- **Sections** (Exhibitions, Events, Radio, About) come from one list in code (`src/lib/sections.ts`)
  and from **Site settings → Sections**: shown on/off, order, teaser text and image. The menu, the
  sitemap and the tiles follow it; a hidden section answers “not found”. About has no tile (the footer
  links it). How to add a section: CONTRIBUTING.md → “Add a section”.
- Without an exhibition or event with a fixed date coming, the radio is the top of the start page:
  the song of the month and, in such a quiet time, the playlists with their preview players.

### Events

- New in the admin: **Events** – party, exhibition opening, video premiere, release, merch drop,
  playlist release, other – with date, “until”, time, location, posters, description, link and
  status *Planning / Published*. `/events` lists them together with the upcoming exhibitions.
- Posters of published events are public, planned ones stay locked.
- **Playlist releases** and **new songs of the month** are announced on the start page only in the
  seven days before their day, and only if no exhibition or other event falls into that week
  (playlist before song).
- New manager section **Events**.

### Exhibitions

- `/exhibitions` has two tabs: **Exhibitions** and **Archive**. `/archive` redirects to the archive tab.
- The **cover** is now one of the exhibition's own images or videos, ticked “Cover” (none ticked =
  the first). It is no longer shown a second time in front of the slideshow. The separate cover upload
  is gone (its database column stays empty until release 5).

### Radio

- New section **Radio** (`/radio`, switched off until you switch it on): **song of the month** with
  listen links to Spotify, SoundCloud or YouTube, a text that takes the song apart (`[1]` links to the
  reference songs), reference songs (original, samples, versions …) and an optional image. Every song
  has its own page `/radio/<month>`. A song comes out on the 1st of its month.
- **Radio settings** (admin): intro text and the playlists on Spotify, SoundCloud and YouTube, shown
  with preview players. New manager section **Radio**, which may also change the radio settings.
- Players load only after the visitor agreed to **that** service; the consent is remembered per
  service and can be reset per service on `/privacy`. On phones SoundCloud shows only its cover with
  the play button.

### Privacy and security

- The privacy policy has a paragraph on **Spotify and SoundCloud** with a reset button each.
- The Content Security Policy allows exactly the players of Spotify, SoundCloud and YouTube.
- Music links are only accepted from the three services; the player addresses are built on the
  server. Images of published songs of the month are public, others stay locked.

### Updating to 4.2

1. **Backup first** (see above). The migrations add the tables for sections, events, songs of the
   month and radio settings, and the “Cover” tick of gallery items. **The cover migration moves data:**
   an old separate cover is ticked in the gallery, or added as the first gallery item and ticked if it
   was not in the gallery yet.
2. No new server variables.
3. Watch the deploy log: five migrations (`site_sections`, `events`, `song_picks`, `radio_settings`,
   `cover_from_gallery`) and then the server start.
4. **Site settings → Sections:** check the order and add teaser texts and images (without an image a
   tile shows a grey frame).
5. **Exhibitions:** check in each exhibition which item is ticked “Cover”.
6. **Radio** (optional): fill in Radio settings, add and publish a song of the month, then add *Radio*
   in Site settings → Sections and tick “Shown”.
7. **Accounts:** give managers who look after events or the radio the new section *Events* or *Radio*.
8. Have the new privacy paragraph on Spotify and SoundCloud checked together with the other legal texts.

## Release 4.0 – exhibition and shop details

- Exhibition page: title, theme and artist fold away when scrolling down; the photos can be swiped in
  the fullscreen view (no slideshow on phones); the fullscreen arrows are invisible click areas; the
  slideshow has no pause button anymore (it holds still under the mouse and on keyboard focus).
- Admin: easier to use on phones.
- Shop: before paying, the buyer ticks that apart from the statutory right of withdrawal there are no
  refunds or exchanges and that return shipping is paid by the buyer (checked on the server, also in
  the terms and on the Stripe page). “Withdraw from contract here” is linked in the footer of the start
  page and the shop pages, no longer on every page.
- Nothing to do when updating (no migrations).

## Release 3.0 – prints shop, security and clean-up

### Shop

- Prints of the photos are sold in the exhibitions: per photo *No price* (nothing shown), *Fixed price*
  (“Add to cart”) or *Price on request* (form); size, material, details and copies left.
- Cart (`/cart`), Stripe Checkout, Stripe webhook, orders and price requests in the admin (section
  *Shop*), e-mails over SMTP (Nodemailer), terms (`/terms`), instructions on withdrawal and the
  withdrawal function (`/withdrawal`).
- Photos for sale get a watermark (site-wide or per exhibition) burned into the web images.
- Shop status in Site settings → Shop, and the preview of prints while the shop is closed.

### Accounts

- Contributor terms: every account except admins accepts them on its account page before uploading or
  changing anything; every upload needs “Rights confirmed”.
- Accounts are no longer locked after wrong passwords; the login is limited per address and account.

### Security

- Rate limits count encoded paths too, IPv6 per /64, with an upper bound in memory; login limits per
  address + account, per address and per account; “Forgot password” 3 per account and hour.
- The upload proof (uploader's e-mail) is no longer part of the public API; small images are saved
  without camera metadata; upload by URL, `/api/og` and Next's image optimizer are off.
- At most 2 running checkouts with limited copies per connection; going back from Stripe frees the
  copies at once; artists/editors cannot move prints to another photo or replace a watermark image.

### SEO and legal

- Exhibition titles and the navigation are in the HTML; photo pages are linked from the gallery and
  carry ImageObject / Product data; sitemap with images and without limit; robots.txt opens the data
  the pages need.
- The shop needs e-mail sending; product safety details (GPSR); “Withdraw from contract here” on every
  page and without JavaScript; import duties notice outside the EU; DSA contact point and “Report this
  content”; privacy policy and contributor terms extended; slideshow pause button.

### For developers

- Shared building blocks (`src/lib/site-identity.ts`, `http.ts`, `slug.ts`, `text.ts`, `page.ts`,
  `src/fields/`), named hooks, Site settings and collections split into folders, template partials,
  browser scripts split by topic with shared slideshow and viewer, checks split per area
  (`scripts/access/`), Prettier, [ARCHITECTURE.md](ARCHITECTURE.md), [CONTRIBUTING.md](CONTRIBUTING.md).

### Updating to 3.0

1. Backup first (see above). The migrations add the shop tables and fields, the checkout key and the
   product safety fields, and remove the account lock columns (`login_attempts`, `lock_until`).
2. Set the new server variables (Railway → Variables): `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`,
   `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`, `EMAIL_FROM_NAME` – see OPERATIONS.md →
   Shop. **The shop stays closed without e-mail sending.**
3. Every account except admins has to accept the contributor terms (again) on its account page.
4. Site settings: check the legal notice (Austria: the business purpose should name the sale of prints),
   Shop → product safety, shipping zones, VAT, e-mail provider; Privacy → hosting. The shop status at
   the top of the Shop tab lists what is missing.
5. Locally, the next `npm run dev` asks once whether to drop `login_attempts` / `lock_until` – answer
   **y**. If it fails with “index … already exists”, run `npm run db:repair-dev` (see CONTRIBUTING.md).
6. Watermarked copies are made on demand in `MEDIA_DIR/watermarked/` (can be deleted at any time).

## Release 2.0 – accounts, artists, QR codes

- Roles: admin, manager (per section), artist, editor; accounts managed by admins.
- Artist profiles with mini pages (`/artist/<id>`) and credits in exhibitions and photos.
- Editors per exhibition.
- Photo pages (`/exhibition/<id>/photo/<photo id>`), short links `/p/<id>` and printable QR labels.
- Log out button in the admin and on the website.
- Security: media only public through a public exhibition, originals only for logged-in accounts,
  login rate limit, query size limits, password rule, startup checks.

### Updating to 2.0

The migrations run on the next start: field names become English (data is kept), all existing accounts
become admins, artists/editors/QR settings are added. Then set `PAYLOAD_PUBLIC_SERVER_URL` to the real
domain before printing any QR code, and create the manager/artist/editor accounts under Accounts.

## Release 1.0 – the gallery

- Exhibitions with posters, cover, gallery (images and videos) and an intro video (YouTube after
  consent); home page slideshow, Exhibitions, Events, Archive, About, legal notice, privacy policy.
- Payload CMS with SQLite, three image sizes per upload, bulk upload, alt texts, visibility
  (locked / locked with link / public) and release (date / coming soon / planning).
- SEO: titles, descriptions, Open Graph, JSON-LD, sitemap.
