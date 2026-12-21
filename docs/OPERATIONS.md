# Tripnjungle CMS

Payload 3 (admin + REST API) with SQLite; Next.js serves the frontend. The site starts empty:
all exhibitions, posters, photos and videos come from the admin panel.

This guide is about running and using the site. For working on the code:
[ARCHITECTURE.md](ARCHITECTURE.md) (how it is built, where to change what),
[CONTRIBUTING.md](CONTRIBUTING.md) (setup, security checklist, schema changes, tests) and
[CHANGELOG.md](CHANGELOG.md) (releases and what to do when updating).

## Running locally

```
cd cms
cp .env.example .env        # fill in PAYLOAD_SECRET
npm install
npm run dev
```

- Frontend: http://localhost:3000/
- Local data (database, uploads, backups) is in `cms/data/` and never committed:
  see [cms/data/README.md](../cms/data/README.md)
- Admin: http://localhost:3000/admin (create the admin user on the first visit)

## Managing content

**The start page** is the hub of the site and fills itself from what is entered below:

1. the **poster of what comes next** – the earliest upcoming exhibition or published event that has a
   poster, large at the top;
2. the **song of the month** (while the radio is shown and a song is out) – big, with its player:
   right below that poster, or **at the very top** if no exhibition or event with a fixed date is coming
   (undated “coming soon” posters then appear under “Coming up”). In such a quiet time the **playlists**
   of the radio settings follow with their preview players (they are the top on their own if no song
   is out yet);
3. **Coming up** – the other upcoming exhibitions and events by date (up to six, then “All events ›”;
   on phones a row of posters to swipe through);
4. **Explore** – one tile per shown section with its teaser text and image (Site settings → Sections,
   in that order). About has no tile, the footer links it.

Events only appear on it while the section *Events* is shown.

**Playlist releases and new songs of the month** have a lower priority: the start page announces them
(also as the large poster) only from seven days before their day up to the day itself, and only if
nothing more important happens in that week – exhibitions and other events first, then playlist
releases (events of the kind *Playlist release*), then the song of the month (it comes out on the 1st of
its month; the radio section has to be shown).

In the admin under **Exhibitions**:

- New exhibition: ID (becomes part of the URL, e.g. `brasil-1` → `/exhibition/brasil-1`), title, theme,
  description, date, time, location, intro video (YouTube), posters, images and videos.
- **Cover**: tick “Cover” at one of the images and videos – it stands for the exhibition on the other
  pages: in the Exhibitions list and as the preview when the link is shared. In the exhibition itself
  it has no special role: it is shown like every other item, at its place in the order (phones start
  with the text, then all items). Without a tick the first item is the cover. (Until release 4.1 the cover was a
  separate upload; the update moved each one into the gallery as its first, ticked item.)
- Add, reorder (drag & drop) or remove photos/videos/posters at any time.
- **Several photos at once**: in the field “Add several photos at once” choose “Create New”, drop all
  files together (10, 20 or more) and save without adding rows. After saving the exhibition they appear
  as new rows at the end of “Images and videos”. Images without a name are shown without a caption.
- **Release**:
  - *Date*: listed under Events, after the date in the **Archive** (the second tab of `/exhibitions`,
    `/exhibitions?view=archive`; the old address `/archive` redirects there).
  - *Coming soon*: no date, always at the end of the events and the posters on the home page.
  - *Planning*: already created and uploaded, but not visible to visitors anywhere (posters neither).
- **Visibility**:
  - *Locked* (default): posters and details are public (Events, home page), the exhibition itself is
    not; its files cannot be fetched.
  - *Locked with link*: like locked, but whoever knows the address `/exhibition/<ID>` sees the
    exhibition. It is missing from the Exhibitions list and the sitemap and is not indexed.
    No password protection: the ID can be guessed, so only use it for uncritical previews.
  - *Public*: visible to everyone, also in the Exhibitions list and the sitemap.
- Images are stored in three WebP sizes on upload (600/1280/2560 px); the original is kept.
- Allowed file types: JPEG, PNG, WebP, AVIF, GIF, MP4, WebM, MOV. No SVG, no HEIC
  (export iPhone photos as JPEG first).
- **Preview**: the sidebar of an exhibition has “Preview (with your login)”. It opens the exhibition with
  your account and also shows locked and planned content (marked as preview). Everywhere else the site
  looks exactly like it does for visitors, even when you are logged in.
- **Photo pages**: every photo has its own page `/exhibition/<ID>/photo/<photo ID>` (large photo, name,
  artist, previous/next). Same visibility as the exhibition: with *Locked* it says “not available yet”.

In the admin under **Events** (admins and managers with the section *Events*):

- Everything that is coming up and is not an exhibition: party, exhibition opening, video premiere,
  release (magazine, music …), merch drop, playlist release (lower priority on the start page, see
  above) or other. Title, ID (anchor on the page:
  `/events#<ID>`), kind, date, time, “until” (for several days), location, posters, description and a
  link (an address on this site such as `/magazine`, or an `https://` link; tickets, video …) with its text.
- **Status**: *Planning* (only in the admin, posters stay locked) or *Published* (listed under Events,
  posters become public). Set it back to *Planning* or delete the event and its posters are locked again,
  unless something else shows them.
- `/events` lists the published events together with the upcoming exhibitions, sorted by date. An event
  stays listed until its day is over (or its “until” day). Exhibitions appear there by themselves – an
  event is only needed for something extra, e.g. the opening party.

**Radio** – song of the month (admins and managers with the section *Radio*):

- Switch it on first: Site settings → Sections → add *Radio*, tick “Shown”. Until then `/radio`
  answers “not found” and it is not in the menu, the start page or the sitemap.
- **Songs of the month** (admin): month (`2026-12`, also the address `/radio/2026-12`), song, artist,
  status *Planning* / *Published*, an optional image (public once published), and
  - **Release**: a song comes out on the 1st of its month. Publish it earlier to have it announced on
    the start page in the week before; `/radio` and its own page show it from the 1st on.
  - **Listen on**: one to three links – Spotify (`open.spotify.com/track/…`), SoundCloud
    (`soundcloud.com/artist/track`, no `on.soundcloud.com` short links) or YouTube; one per service.
    The first one is the player, the others appear as “Also on …”.
  - **Text**: the song taken apart. Blank line = paragraph, `## ` = heading, `- ` = list; `[1]`, `[2]` …
    link to the reference songs below.
  - **Reference songs**: original, samples, remixes, other versions, influences – each with role,
    optional link (same three services) and a short note.
- `/radio` shows the newest published song big, the playlists and all earlier songs; every song also
  has its own page to share. **Radio settings** (admin): intro text and the links to the playlists on
  Spotify (`open.spotify.com/playlist/…`), SoundCloud (`soundcloud.com/…/sets/…`) and YouTube
  (`youtube.com/playlist?list=…`); each one gets a preview player under “Playlists” (other links, e.g. a
  profile page, stay a plain link).
- Players load only after the visitor agreed to that service (see “Consent” below); before that the page
  shows a notice and an “Open on …” link. On phones SoundCloud shows only the cover with the play
  button, because name and waveform do not fit.

## Accounts and roles

Accounts are managed by admins under **Accounts**. Everybody changes their own name and password via
the avatar (top right). An admin sets the first password and tells the person; they change it after
logging in. “Forgot password” on the login page sends a reset link once e-mail is set up (`SMTP_HOST`,
`SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`; without them e-mails only appear in the log). Passwords need at least 12 characters. Too many wrong
tries from one address pause the login there for 15 minutes; the account itself is never locked, so
logging in from another network still works.

**Log out**: in the admin with the “Log out” button (top right, next to the account name and role);
on the website, logged-in accounts find “Admin” and “Log out” at the end of the menu. Logging out
ends the session on the server, not only in the browser.

| Role | May |
|---|---|
| **Admin** | Everything: accounts, site settings, all sections. The very first account always becomes admin. |
| **Manager** | Everything in the sections ticked under “Sections” (one manager account per sub page): *Exhibitions* (exhibitions, media, artists, prints, prices and watermark of an exhibition), *Events* (the events and their posters), *Radio* (songs of the month, radio settings) and *Shop* (orders and price requests with the buyers' data). No accounts, no site settings. |
| **Artist** | Linked to an artist profile (“Artist profile”). Creates exhibitions (always *Planning* + *Locked*, credited to the own profile), edits the exhibitions that credit the profile and the profile itself. Cannot publish, delete or change IDs. |
| **Editor** | Edits the content of the exhibitions they are assigned to (texts, captions, alt texts, photos and their order). Cannot publish, create, delete or change IDs. |

- Only admins change roles, also not on their own account. The last admin cannot be deleted or demoted.
- **Assign an editor**: in the exhibition, sidebar → **Editors** (managers and admins only).
- Artists and editors only see their own exhibitions, the media of those and their own uploads.
- Artists and editors can only **add** photos that are public already or that they uploaded themselves
  (as poster, gallery item or portrait). Other locked photos need a manager – otherwise they
  could publish a photo a manager keeps locked.
- Their own uploads can be changed or deleted only while they are still locked; once a photo is public,
  only managers change it.
- “Created by” / “Last changed by” in the sidebar show who did what; visitors never see account details.

**Contributor terms and responsibility** (every account except admins – artists, editors, managers):

- After the first login (and whenever the text changes) the account has to accept the **contributor
  terms**: click the account (top right) → read the text → “I have read and accept these terms”. Until
  then it cannot upload files or change exhibitions and artist profiles (checked on the server); a red
  notice in the admin says so. Only the account itself can accept – an admin cannot do it for others.
- The terms make the uploader responsible for their uploads: they confirm holding all rights (copyright,
  consent of the people shown) and that nothing is unlawful, and they indemnify the operator against claims
  of third parties if they are at fault, also through negligence (e.g. not checking a file). An indemnity
  regardless of any fault would usually not hold in standard terms (§ 879 Abs. 3 ABGB / § 307 BGB).
  Criminal responsibility always lies with the uploader. The operator still has to remove unlawful
  content as soon as they learn about it (DSA Art. 6) – no agreement changes that. Have the text checked.
- **Every upload** additionally needs the checkbox **“Rights confirmed”**. Several files at once (bulk
  upload, “Add several photos at once”): **“Edit all” → choose “Rights confirmed” → tick it once** for all
  files. Admin uploads do not need it.
- **Proof** that admins see: on the account – date, version and a copy of the accepted text; on every
  upload – “Rights confirmed on” and “Rights confirmed by” (e-mail and account id, kept even if the account
  is deleted). Neither can be changed afterwards.
- Text: Site settings → **Contributor terms** (empty = standard text in `src/backend/contributor-terms.ts`).
  The standard text names the operator and follows the country of the legal notice, so filling in or
  changing these also asks every account to accept again.

## Artists

Under **Artists**: name, ID (URL), portrait and the kind of artist page `/artist/<ID>`:

- *Mini page on Tripnjungle*: portrait, short text, website/Instagram, contact and the public exhibitions.
  Contact either **via Tripnjungle** (contact e-mail of the Site settings) or the **artist's own details**;
  those are only published when “The artist agreed to publish these contact details” is ticked.
- *Link to the artist's own website*: `/artist/<ID>` forwards there.

Exhibitions credit artists under **Artists** (“by …” with a link, “About the artist” below the gallery).
A single photo by someone else gets its own **Artist of this photo** in its row.

## QR codes

Every photo has a QR code in its row under “Images and videos” (after saving the exhibition):
**Copy QR image**, **Copy link** and **Download PDF** (printable label). The sidebar has
**All QR codes as PDF** (one label per page). Size (A6, A5, 10 × 10 cm) and texts: **Site settings → QR codes**.

- The code contains the short link `https://your-domain.com/p/<photo ID>`, which forwards to the photo
  page. Printed codes keep working when addresses change later.
- **Before printing**: `PAYLOAD_PUBLIC_SERVER_URL` must be the real domain (the admin warns while it is
  `localhost` or a Railway address), and the exhibition must be *Locked with link* or *Public* by the
  time visitors scan – otherwise the page says “not available yet”.

## Shop

Prints of the photos are sold directly in the exhibitions; there is no separate shop page.

**Offering a print:** Exhibitions → Images and videos → a photo → **Prints for sale** → add a row:
name (e.g. “Fine art print A3”), width/height in cm, paper/material, further details (edition, signed,
frame …), *Copies for sale in total* (empty = no limit) and the **price**:

- *No price* (default): nothing is shown, the photo is just shown – no button, no watermark. Also the way
  to pause an offer without losing its details. A fixed price without an amount counts as *No price*.
- *Fixed price* (EUR, the final price for the buyer): “Add to cart”.
- *Price on request*: “Request price” form; the request is stored under Shop → Price requests and
  e-mailed to the shop address. Answer by e-mail.

Only managers of the section Exhibitions (and admins) set prints and prices; artists and editors cannot
change them. Only photos can be sold, not videos.

Visitors see “Prints from €… ›” below the photo (exhibition page: a dialog) or the list of prints (photo
page) with size, material, details, price with VAT note, and how many copies are left (“3 of 5 left”,
“Sold out”). Top right, “Cart (n)” appears as soon as something is in the cart.

**Watermark:** every photo with a fixed price or price on request is shown with a light watermark,
wherever it appears on the website (gallery, cover, poster, photo page, link previews, Stripe). The
watermark is burned into the web images (`/media-wm/…`); visitors cannot load the files without it.
Logged-in accounts (admin, preview) still see the photos without the watermark. Settings under Site
settings → Shop → Watermark: image (PNG with transparency, e.g. a white logo; empty = the built-in
“TRIPNJUNGLE” lettering), opacity, size and position (center, bottom right, tiled). Each exhibition can
choose its own image (sidebar → *Watermark*). The watermark is never printed. Setting a photo back to
*No price* removes the watermark again.

**Cart** (`/cart`): every item with photo, print, size, material, details, artist, exhibition, quantity
and price; country of delivery → shipping costs, delivery time, total, VAT note; seller, payment methods,
right of withdrawal and terms. “Continue to payment” opens the Stripe payment page; the order becomes
binding with “Pay” there. Afterwards the buyer lands on `/order/thanks` and gets the order confirmation by
e-mail (items, prices, address, terms and the instructions on withdrawal).

**Copies left** are counted from the orders: paid, shipped, payment pending and checkouts still running
(held for 35 minutes) count; cancelled, expired and refunded orders free their copies again. Nothing is
written into the exhibition, so editing an exhibition never changes the stock. To sell a copy elsewhere,
lower *Copies for sale in total*.

**Orders** (Shop → Orders; admins and managers with the section *Shop*): *Checkout started* →
*Paid – to ship* → set **Shipped** (with tracking number/link) and the buyer gets an e-mail. *Cancelled*
and *Refunded* free the copies; the refund itself is made in the Stripe dashboard. Amounts, items and
addresses cannot be changed. Only admins delete orders; keep them for the retention period (Austria
7 years, Germany up to 10 years). Payments with a delayed method (SEPA) stay *Payment pending* until
Stripe confirms them. Problems (e-mail not sent, amount differs) are noted in *Internal note*.

**Withdrawal:** `/withdrawal` shows the instructions, the model form and the withdrawal function required
since 19 June 2026 (name, order number, e-mail, “Confirm withdrawal”) – the start page and the shop pages (cart, order thanks, terms) link it in the footer
(“Withdraw from contract here”), every order confirmation too, and the form also works without JavaScript.
The order then shows “Withdrawal received” (a second withdrawal is added below, the date of the first
stays); the buyer and the shop get an e-mail.

**Shop status:** the top of Site settings → Shop shows whether the shop is open for visitors and what is
still missing (switch, Stripe keys, **e-mail sending**, shipping zone; legal notice, manufacturer, shipping
outside the EU and VAT as recommendations). While the
shop is closed, visitors see no prices at all – check the prints with **“Preview (with your login)”** in
the exhibition: there they appear with a note “the shop is closed” and the buttons disabled.

**Site settings → Shop:** shop open (only takes effect with the Stripe keys and at least one shipping
zone), e-mail for orders (empty = e-mail of the legal notice), VAT (*small business* with the standard note
of the country, or *prices include VAT* with the rate), **shipping zones** (countries, cost per order, free
from, delivery time), a note for the cart, watermark, **terms** (`/terms`) and **instructions on
withdrawal** (`/withdrawal`) – both empty = standard texts filled in from the legal notice; have them
checked before going live – and the e-mail provider for the privacy policy (section 7 there).

**Setup (once):**

1. Stripe account (stripe.com): activate payments, choose the payment methods under Settings → Payment
   methods (card, Apple/Google Pay, EPS, SEPA …); Checkout shows the active ones.
2. Railway → Variables: `STRIPE_SECRET_KEY` (first `sk_test_…`, later `sk_live_…`) and
   `STRIPE_WEBHOOK_SECRET`: Stripe → Developers → Webhooks → add endpoint
   `https://your-domain.com/shop/webhook` with the events `checkout.session.completed`,
   `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed` and
   `checkout.session.expired`, then copy its signing secret (`whsec_…`). Test and live mode have
   different keys and webhooks.
3. E-mail: `SMTP_HOST`, `SMTP_PORT` (587), `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`
   (e.g. `shop@your-domain.com`), `EMAIL_FROM_NAME`. **The shop only opens with `SMTP_HOST`**: buyers must
   get the order confirmation with terms and withdrawal instructions by e-mail (durable medium). Until you
   have your own address, an existing mailbox with an app password works (e.g. `smtp.gmail.com`, 587).
   Set up SPF/DKIM for the sender domain at the mail provider, otherwise confirmations land in spam.
4. Site settings → Legal notice complete; → Shop: shipping zones, VAT, shop e-mail, watermark, e-mail
   provider. Check `/terms`, `/withdrawal` and `/privacy` (no yellow marks). Then tick *Shop is open*.
5. Test order in Stripe test mode with the card `4242 4242 4242 4242`: the order appears as *Paid*, the
   e-mails arrive, the copies left go down; set *Shipped*. Then switch the keys to live mode.

Locally, `stripe listen --forward-to localhost:3000/shop/webhook` (Stripe CLI) forwards the webhooks and
prints the `whsec_…` for `.env`.

**Legal routines for the shop** (have the texts checked by a lawyer before going live):

- **Product safety (GPSR):** the manufacturer with postal and e-mail address is shown with every print, in
  the cart and in the order confirmation (Site settings → Shop → Product safety; empty = the operator of the
  legal notice). Put the same details and the print (exhibition, photo, print name) on a label on the back
  of each print or on its packaging.
- **Price on request:** before you agree on a sale by e-mail, send the price incl. VAT note and shipping
  costs, the terms (`/terms`) and the instructions on withdrawal (`/withdrawal`); confirm the agreed sale
  by e-mail again. Payment and shipping as agreed.
- **Outside the EU:** buyers are told automatically that import duties and taxes may apply (cart and
  Stripe page). Add a customs declaration (CN22/CN23) to the parcel.
- **Deleting data:** price requests – delete them once settled (Shop → Price requests); orders – keep them
  for the retention period (Austria 7 years, Germany up to 10 years), then delete them (admins); the
  record of a withdrawal stays with its order.
- **Accessibility:** as a micro-enterprise (fewer than 10 people, at most €2 million turnover) the shop is
  not bound by the accessibility acts (BaFG in Austria, BFSG in Germany); the basics are done anyway
  (the exhibition slideshow holds still under the mouse and on keyboard focus, forms without
  JavaScript, alt texts).
- **Illegal content (Digital Services Act):** the legal notice names the contact point and how to report
  content; every photo page has “Report this content”. Check reports without delay, remove unlawful
  content and tell the reporter and the uploader what you decided and why.

**Later – print on demand:** the order items keep a full snapshot (photo, print, size, material,
quantity, address), so a print lab API can be added as a step after “paid” without changing the shop.

## Security notes

- **Login** (`src/proxy.ts`, then “429 Too Many Requests”): 5 tries per address and account and
  20 per address in 15 minutes, 50 per account and hour from all addresses together; “Forgot password”
  3 times per account and hour. Accounts are **not locked** after wrong passwords: a lock would let
  anybody keep the admin out with a few tries – an address that is blocked only blocks itself.
  Sessions are stored on the server (logging out ends them), cookies are `httpOnly`, `SameSite=Strict`
  and `secure` on https.
- **Startup**: the server refuses to start with a `PAYLOAD_SECRET` shorter than 32 characters
  (`openssl rand -hex 32` gives 64) and warns in production without `PAYLOAD_PUBLIC_SERVER_URL`.
- **Photos**: visitors only get the generated WebP sizes. Original photos (with camera data such as
  GPS position and time) are only delivered to logged-in accounts. Images too small for a generated
  size (at most 600 px wide) are delivered as uploaded, so they are saved without metadata on upload.
  Locked media are never delivered to visitors; `/api/media` itself is not public (the site gets media
  through exhibitions/artists). Who confirmed the rights of an upload (e-mail) is only visible in the
  admin area. Next's image optimizer (`/_next/image`) is switched off: it would keep copies of files
  whose delivery depends on the login.
- **Caching**: media files are only cached by the browser (`private`, one week), never by shared
  caches, because what may be delivered depends on the login. Pages are cached publicly and never
  contain anything account-specific.
- **“Locked with link”**: lists (`/api/public/exhibitions`, `/api/exhibitions`) show such exhibitions like locked ones (poster and
  details); the content only comes with a lookup of exactly that ID. The ID is part of those public
  lists, so the address is **not a secret**: use it only for previews that anybody may see.
- **API limits**: visitors, artists and editors get at most 100 results per request; `depth` is at most 2.
- **Uploads**: only JPEG, PNG, WebP, AVIF, GIF, MP4, WebM and QuickTime (checked from the file content,
  no SVG); files are served with a sandbox CSP. Files only come from the own computer (“paste URL” is
  off, so the server never fetches addresses for an account). Payload's preview image endpoint
  (`/api/og`) is off.
- **Rate limits** (`src/proxy.ts`): the path is normalized first (`/api/users/l%6Fgin` counts as
  `/api/users/login`); IPv6 addresses count per /64 network, which one connection usually owns.
- **Shop**: prices, names and copies left always come from the server (the browser only sends which
  print and how many); prints of locked or planned exhibitions cannot be bought. Card data never reaches
  this server (Stripe Checkout). Webhooks are only accepted with a valid Stripe signature and are
  processed once even when Stripe repeats them. The shop routes (`/shop/*`) only accept requests from the
  site itself (Origin header) and are limited per IP address in `src/proxy.ts` (checkout 10, price
  requests 5, withdrawals 5 per 15 minutes). Price requests are only e-mailed to the shop and the
  withdrawal acknowledgement only to the address stored with the order: the forms cannot send e-mails to
  strangers. Orders and price requests are only visible to admins and managers of the section *Shop*.
  Artists and editors cannot change prints, and cannot put another photo into a gallery item that has
  prints. Watermark images can only be changed or deleted by managers. A second withdrawal for the same
  order is added below the first one; the date of the first stays.
- **Watermark**: for photos for sale, visitors get only the watermarked copies (`/media-wm/…`, made
  with sharp, without EXIF); the plain files of such photos answer 404 to them.
- `npm run test:access` checks all of this against a temporary database.

Accepted on purpose (known, low risk):

- **Artist redirect**: an artist account with *Link to the artist's own website* chooses the target
  itself, so `/artist/<ID>` can forward to any https address. All artist accounts are known personally
  and their pages are checked.
- `npm audit` reports 5 moderate findings in esbuild inside `drizzle-kit` (development tool of the
  SQLite adapter; no fix available, do **not** run `npm audit fix --force`). They disappear with a
  Payload update that ships a newer drizzle-kit.
- `/p/<photo ID>` reveals which exhibition (ID) a photo belongs to; exhibition IDs are public anyway.
- Videos keep their metadata (removing it needs ffmpeg).
- On a completely empty database, the first account created becomes admin – create it right after
  the first deploy.
- The login rate limit counts per server process; with several instances it multiplies. The same holds
  for the lock that stops two checkouts from taking the last copy: run the site as one instance.
- A checkout holds its copies for 35 minutes even if nobody pays. One connection can have at most 2
  running checkouts with limited copies (stored only as an anonymous key, removed when the checkout
  ends), and going back from the Stripe page frees the copies at once. A unique print may still show
  “Sold out” for a while and come back. Many buyers on one network (e.g. the Wi-Fi at an opening)
  share that limit of 2 at the same moment.
- Admins and the preview see photos for sale without the watermark (they are logged in). A watermark
  makes copying harder, it does not make it impossible.

## Site settings (About, legal notice, privacy)

In the admin under **Site settings** (globals); fill in everything before going live:

- **About**: site description for search engines, About text (blank line = paragraph), contact e-mail.
- **Sections**: which sections of the website are shown (menu, start page, sitemap) and in which order
  (drag the rows), each with a teaser text and image for the start page. Exhibitions are always shown;
  a section that is not listed keeps its default (new sections stay hidden). A hidden section's pages
  answer “not found”. How to add a new section: [CONTRIBUTING.md → Add a section](CONTRIBUTING.md#add-a-section).
- **Legal notice**: country (Germany/Austria, controls the legal references), name, address,
  e-mail, phone, legal form/register/VAT ID if applicable, person responsible under § 18 MStV (Germany only).
- **Privacy**: hosting provider (name, address, server location, based outside the EU yes/no, link to
  its privacy policy), optional additional text.

The pages `/imprint` and `/privacy` are generated from it; they are linked in the footer of every page.
Missing details are highlighted in yellow on the page so nothing goes live empty.

**Consent (YouTube, Spotify, SoundCloud):** videos and radio players are only loaded after a click on
“Play …” (notice card with a link to the privacy policy, two-click solution), separately for each service.
The decision is remembered per service in the browser; only then is the YouTube API preloaded in the
background. `/privacy` has a reset button per service. That is why the site needs no cookie banner: these
players are the only third parties and load only on request, the admin cookie is technically necessary.
Have the privacy text on Spotify and SoundCloud checked as well.

## Hosting (Railway)

One-time setup, about an hour. Everything else happens in the admin afterwards.

1. Commit everything and push it to GitHub (`.env`, `*.db` and `cms/data/` stay out via .gitignore).
2. Sign in at railway.com, **New Project → Deploy from GitHub repo**, pick this repo.
3. In the service under **Settings**:
   - **Root Directory: `cms`** (otherwise Railway finds no package.json)
   - **Region: Europe** (Amsterdam). The data then stays in the EU.
   - Build and start come from `cms/railway.json` (`npm run build`, `npm start`, health check `/robots.txt`).
4. Create a **volume** (right-click the service → Attach Volume), mount path **`/data`**.
   Database and media live there; without a volume everything is gone after every deploy.
5. Under **Variables** set:
   - `PAYLOAD_SECRET` – long random string, e.g. from `openssl rand -hex 32`; never share it
   - `DATABASE_URI=file:/data/tripnjungle.db`
   - `MEDIA_DIR=/data/media`
   - `PAYLOAD_PUBLIC_SERVER_URL=https://your-domain.com` (no trailing slash; until the domain is set up,
     use the `https://….up.railway.app` address generated by Railway)
6. **Settings → Networking → Custom Domain**: enter the domain and set the CNAME shown at your registrar.
   Railway sets up HTTPS automatically. Then change `PAYLOAD_PUBLIC_SERVER_URL` to the domain
   (triggers a restart).
7. Right after the first successful deploy, open `https://your-domain.com/admin` **immediately** and
   create the admin user. Whoever does that first is admin (the first account always gets the role
   admin). Use a strong password (at least 12 characters).
8. Fill in the **Site settings**. For the privacy policy under Privacy:
   - Hosting provider: `Railway Corporation`, address as in the imprint/terms on railway.com
   - Server location: `Amsterdam, Netherlands (EU)`
   - **Tick “outside the EU/EEA”** (US company, even though the server is in the EU)
   - Link to Railway's privacy policy (railway.com/legal/privacy)
   - Accept or file Railway's data processing agreement (DPA) under railway.com/legal.
9. Check: home page, `/robots.txt` and `/sitemap.xml` show the domain, `/imprint` and `/privacy`
   without yellow highlights, upload a test poster, test the video notice and the player.
10. Register the domain in Google Search Console and submit the sitemap `https://your-domain.com/sitemap.xml`.

Every further push to the connected branch triggers a build and deploy automatically. `npm start` first
runs the database migrations (`src/backend/migrations`) and then starts the server.

**Updating to a new release:** see [CHANGELOG.md](CHANGELOG.md) – it lists for every release what the
migrations change and what to set up afterwards. Always download a backup first.

**Backup:** Railway does not keep permanent volume backups automatically. Daily snapshots can be enabled
under Volume → Backups (paid). In addition, download `tripnjungle.db` and `media/` from the volume now
and then (Railway CLI: `railway ssh` or volume download) and keep them locally in a dated folder under
`cms/data/backups/` (e.g. `cms/data/backups/2026-12-20-railway/`), which git ignores.

**Cost:** Hobby plan about 5 USD/month including credit; the site uses little of it.

For your own server (VPS) the same applies: Node 24, `.env` as above, `npm ci && npm run build`,
`npm start` under PM2/systemd, Caddy or nginx as HTTPS proxy in front.

## Changing the schema

Migrations, renames, delete rules and repairing a local database: [CONTRIBUTING.md → Changing the
schema](CONTRIBUTING.md#changing-the-schema). `npm run test:access` checks all access rules, the shop,
the watermark, SEO and the legal pages against a temporary database – run it after every change.

## Files

Folder map and “where do I change what”: [ARCHITECTURE.md](ARCHITECTURE.md#folder-map).
