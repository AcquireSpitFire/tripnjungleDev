# Contributing

How to work on Tripnjungle without breaking it. Start with [ARCHITECTURE.md](ARCHITECTURE.md) for
the big picture; [OPERATIONS.md](OPERATIONS.md) explains running and operating the site.

Paths like `src/…`, `scripts/…` or `public/…` are inside `cms/`, the app; the documents are in `docs/`.

## Setup

Node `^22.23.4` or `>=24.22.1` (see `package.json` → `engines`).

```
cd cms
cp .env.example .env     # PAYLOAD_SECRET: openssl rand -hex 32
npm install
npm run dev              # http://localhost:3000, admin at /admin (the first account becomes admin)
```

Only one `next dev` per folder can run at a time. For a second server (e.g. to test with a copy of
the database) use a production build: `npm run build`, then
`DATABASE_URI=file:/path/to/copy.db npx next start -p 3006`.

## Everyday commands

| Command | What it does |
| --- | --- |
| `npm run dev` | development server; pushes schema changes into the local database automatically |
| `npm test` | unit tests, access checks and page snapshots together |
| `npm run test:unit` | unit tests of the rules that need no database (`tests/unit/`, under a second) |
| `npm run test:access` | all checks (access rules, shop, watermark, SEO, legal) against a **temporary** database |
| `npm run test:pages` | snapshots of every public page (`scripts/pages/`); `-- --update` after an intended change |
| `npm run build` | production build – run it before every commit that touches `src/` or `next.config.ts` |
| `npx tsc --noEmit` | type check |
| `npm run format` / `format:check` | Prettier over `src`, `scripts`, `public/js` |
| `npm run generate:types` | `src/payload-types.ts` after a field change |
| `npm run generate:importmap` | after adding or moving an admin component |
| `npm run migrate:create -- <name>` | a migration after a schema change (production uses only migrations) |
| `npm run db:repair-dev` | repairs a local database whose dev push fails (preview; `-- --yes` to repair) |

## Security checklist

Security comes first. Before every change, go through this list:

- **Access only through `src/backend/access/roles.ts`.** Never check roles by hand in a hook or
  route. A new collection or field gets `access` (collection and, where needed, field level).
- **Server-only values** (lock flags, keys, proofs, order snapshots) use `serverOnly` /
  `hiddenServerOnly` from `src/backend/fields/server-only.ts` and are written with
  `overrideAccess: true` by the server only.
- **Pages load data as a visitor**: `findPublicExhibitions` (`src/services/public-exhibitions.ts`;
  never `overrideAccess: true` for page content). What is not public must not reach the HTML – not
  even an image address. The browser gets its data only from `/api/public/` (`src/app/api/public/`):
  as a visitor, in the page format of `src/web/public-api.ts` (a new field is added there on
  purpose, never a whole document), and with the login only for `?preview`.
- **Templates**: `{{value}}` is escaped. `{{{value}}}` is raw HTML and only for HTML the server
  built itself – with ``html`…` `` (`src/shared/html.ts`), which escapes every inserted value unless
  it is another ``html`…` ``. Never concatenate HTML strings, and never pass text from a visitor or
  the admin through `trustedHtml`. Comments in templates stay on the server.
- **Form routes** of the shop use `shopPost` (`src/web/shop-post.ts`): same origin and a small JSON
  body are checked there. Other POST routes check `isSameOrigin` themselves.
- **Rate limits**: a new endpoint that sends e-mails, holds stock or checks secrets gets a limit in
  `src/proxy.ts`.
- **Uploads**: only the MIME types in `src/backend/collections/Media.ts`; never SVG.
- **No secrets in the code or the repository**: everything secret comes from `.env` / Railway
  variables.
- **Every rule gets a check** in `scripts/access/` (positive and negative: "may" and "may not").

## Changing the schema

1. Change the collection/global, then `npm run generate:types`.
2. `npm run migrate:create -- <short_name>` and **read the generated SQL**. A rebuild of a whole
   table (`CREATE TABLE __new_…`) is a warning sign – see below.
3. Test the migration on an empty database and on a copy of a real one:
   `DATABASE_URI=file:/tmp/fresh.db npm run migrate`.
4. Commit the migration (`.ts` and `.json`) together with the change.

**Known trap (drizzle-kit, SQLite):** adding a **relationship** (a column with a foreign key) to an
**existing** table, or changing a column default, makes the local dev push rebuild the table and
fail later with "index … already exists". Prefer text/number/checkbox fields or a new table. If it
happened, `npm run db:repair-dev` fixes the local database (it makes a backup in `data/backups/`
first and checks row counts and foreign keys). Production is not affected: it only runs migrations (`npm start`).

When a migration drops a column, the next local `npm run dev` asks whether to accept it – answer
**y** after reading what it drops.

**Renames** (a field or array gets a new name): `migrate:create` asks in the terminal whether a
table or column was renamed or newly created and cannot run without an interactive terminal; if it
treats it as new, the data is lost. In that case write the migration by hand with
`ALTER TABLE … RENAME …` and create the schema snapshot with
`PAYLOAD_MIGRATING=true npx tsx --env-file=.env scripts/write-schema-snapshot.ts <yyyymmdd_hhmmss_name>`
(example: `src/backend/migrations/20261122_230000_english_field_names.ts`).

**Delete rules:** `migrate:create` adds references to other collections (e.g. `created_by_id`)
without their delete rule; add `ON DELETE SET NULL` (single reference) or `ON DELETE CASCADE`
(`*_rels` tables) by hand as in the generated `.json` snapshot (see the migrations of release 2.0
and `20261125_183903_shop`).

## Code conventions

- **English** everywhere: code, comments, admin labels, docs.
- **Layers**: new code goes into the layer that matches what it needs (ARCHITECTURE.md → Layers):
  pure rules into `src/domain/`, database or payment into `src/services/`, Payload config and hooks
  into `src/backend/`, HTML and responses into `src/web/`; routes in `src/app/` only wire them
  together. `npm test` fails on an import against the layer rules – move the shared piece down
  instead of allowing the import.
- **Comments say why**, not what. Every file starts with a short comment on its job.
- **Named functions** for hooks (`src/backend/collections/*/hooks.ts`), one job each; list them in
  the order they run.
- **Shared helpers instead of copies**: `serverUrl()` / `SITE_NAME` (`src/shared/site-identity.ts`),
  `getPayloadClient()` (`src/backend/payload-client.ts`), `json` / `errorJson` / `isSameOrigin`
  (`src/shared/http.ts`), `isSlug` (`src/shared/slug.ts`), text helpers (`src/shared/text.ts`), page
  values and `notFoundPage` (`src/web/page.ts`), image sizes and srcsets
  (`src/domain/media-sizes.ts`), media addresses (`src/domain/media-url.ts`), visitor queries
  (`src/services/public-exhibitions.ts`).
- **Extend by adding, not by editing**: things that come in kinds (sections, sitemap pages, start
  page announcements, music services, media that make a file public, payment events, payment
  providers) are lists of entries – a new kind is one more entry, the code that uses the list stays
  as it is (ARCHITECTURE.md → Extension points). When a new kind needs an `if` somewhere else, the
  list is missing something.
- **No dead code**: `tsc` runs with `noUnusedLocals`; remove an import when its last use goes.
- **Browser scripts** are ES modules without a build step: import what a file uses
  (`import { isLocked } from "./data.js"`, with the `.js` ending) and export only what other files
  use. Only entry modules (`site.js` and the page's module in its template) may do something when
  they load; a shared module only exports. They use semicolons and double quotes (Prettier keeps
  that via an override). A value the server's rules already know (a limit, a label, a host) goes
  into `src/web/browser-config.ts` and is read from `public/js/config.js`, not copied.
- **Formatting**: Prettier (`npm run format`); line endings stay as they are (Windows working copies
  use CRLF, the repository LF).

## Add a section

The website is split into sections (Exhibitions, Events, About, …). The menu, the sitemap and the
start page tiles come from one list, `SECTIONS` in `src/domain/sections.ts`, combined with **Site
settings → Sections** (shown on/off, order, teaser). To add one, e.g. “Radio”:

1. **List entry**: add an entry to the list in `src/domain/sections.ts` (`key`, `path`, `label`,
   `priority`, `shownByDefault: false` so it stays hidden until it is ready); `SectionKey` follows
   from it. Run `npm run generate:types` (until then `npx tsc` fails on
   `SECTION_KEYS_MATCH_SITE_SETTINGS`) and `npm run migrate:create -- <name>`: the key is a new
   option of the select in Site settings → Sections.
2. **Pages**: a route `src/app/<path>/route.ts` with a template in `src/web/templates/` and, if
   needed, a page module in `public/js/pages/`. Use `renderStaticPage({ …, section: '<key>' })`, or for a
   route that renders itself `export const GET = sectionRoute('<key>', async ({ payload, nav }) =>
   …)` (`src/web/section-pages.ts`), so the menu is there and a hidden section answers 404.
3. **Content**: a collection if the section has its own content (access: visitors read only
   published documents). Media it shows publicly need a source in `MEDIA_LOCK_SOURCES`
   (`src/backend/media-lock/sources.ts`), and its hooks call `syncMediaLocks` with the media
   before and after a change.
4. **Sitemap and start page**: the main page is added automatically; add sub pages (e.g. one per
   document) as a source in `SITEMAP_SOURCES` (`src/services/sitemap.ts`), and what the start
   page should announce as a source in `COMING_UP_SOURCES` (`src/services/coming-up.ts`). With
   `section: '<key>'` a source is only asked while the section is shown.
5. **Checks**: a file in `scripts/access/` (hidden → 404, only published content visible, media
   lock).
6. **Go live**: Site settings → Sections → add the section, tick “Shown”, add teaser text and image
   (a section with `tile: false` in `SECTIONS` gets no start page tile, e.g. About).

## Tests

Three kinds, all run by `npm test`:

| Kind | Where | Use it for |
| --- | --- | --- |
| Unit tests | `tests/unit/*.test.ts` | rules that need no database: pure functions (text, visibility, prices, sections …) |
| Access checks | `scripts/access/` | permissions, hooks, the shop – everything that needs Payload and a database |
| Page snapshots | `scripts/pages/` | the HTML and JSON every visitor gets: a refactoring must not change them |

### Unit tests

Plain [`node:test`](https://nodejs.org/api/test.html) files (`describe`, `it`,
`node:assert/strict`), run through `tsx`. One file per area; import the code with relative paths. A
function that needs no database belongs here, not in the access checks: it is checked in
milliseconds.

`tests/unit/emails.test.ts` is the golden master of the shop's e-mails (text and HTML, in
`tests/unit/snapshots/emails.json`): after an intended change run
`UPDATE_SNAPSHOTS=1 npm run test:unit` and read the diff before committing it.

### Page snapshots

`npm run test:pages` seeds fixed test data (`scripts/pages/fixture.ts`) into a temporary database,
calls every request listed in `scripts/pages/requests.ts` and compares status, the important headers
and the body with `scripts/pages/snapshots/<name>.snap`. A difference is written next to them as
`actual-<name>.snap` (not committed).

- A change that should not change what visitors get (refactoring): all snapshots must stay the same.
- An intended change: `npm run test:pages -- --update`, then read the diff of the snapshots before
  committing them together with the change.
- A new page: add a request to `scripts/pages/requests.ts` (and test data to the fixture if needed).

### Access checks

`npm run test:access` runs `scripts/check-access.ts`, which runs the areas in `scripts/access/` in
order against a temporary database. Each area is `export async function check…(t)`:

- `t.check(name, condition, detail?)` and `t.fails(name, action)` record ✓/✗.
- `t.file()` makes a small PNG upload, `t.as(user)` runs the Local API as that account.
- Test data an area creates for later areas goes into `t.f` (`Object.assign(t.f, { … })`); later
  areas read it with `const { … } = t.f`.

Add a new area as its own file and register it in `scripts/check-access.ts`. A check must fail when
the rule is broken – try it once by breaking the rule on purpose.

For pages, also look at them in a real browser (production build, headless Edge/Chrome or your own):
no script errors in the console, slideshow, fullscreen view, print dialog, cart, menu on a phone,
withdrawal form, the radio player after consent and the admin preview (`?preview`). The page
snapshots only see the HTML the server sends, not what the browser modules make of it.

## Dependencies

- **Ask before adding a package or an external service.** Every dependency is code that runs with
  full rights.
- `npm audit` currently reports 5 moderate findings in esbuild inside `drizzle-kit` (a development
  tool of the SQLite adapter; no fix available). Do **not** run `npm audit fix --force`: it may
  install breaking versions of other packages.
- Update Payload packages together (`payload`, `@payloadcms/*`) to the same version.

## Commits

- Small, focused commits with a clear subject: `Area: what changed` (e.g. `Security: …`, `Shop: …`,
  `Refactor: …`, `Docs: …`). The body says why and lists behaviour changes.
- Larger work goes on its own branch, one branch per topic (e.g. `claude/refactor-08-browser-modules`),
  one commit per step, and is merged with a merge commit (`git merge --no-ff`), so
  `git log --first-parent` reads like a list of topics and each topic keeps its steps.
- Before committing: `npx tsc --noEmit`, `npm test` ("All checks passed." twice), `npm run build`,
  `npm run format:check`.
- Never commit `.env`, databases (`*.db`) or the local data in `cms/data/` (git ignores all of it but
  its README).

## Instructions for AI assistants

All of them live in `.claude/` at the repository root, so they are found in one place and new ones
do not end up scattered across the repository:

- `.claude/CLAUDE.md`: what an assistant reads first (short; points to these documents)
- `.claude/rules/<topic>.md`: rules on one topic; frontmatter `paths:` limits a rule to matching
  files (e.g. `nextjs.md` for `cms/**`). Every `.md` in `rules/` is loaded, so put nothing else there.
- `.claude/skills/<name>/SKILL.md`: skills, each in its own folder with its files
  - `architecture`: where new code goes (layers, extension points, tests that prove it)
  - `git-workflow`: topic branch, one commit per change, checks, merge commit, push
  - `web-security`: review of a change against the security checklist
  - `seo`: titles, robots, Open Graph, JSON-LD, sitemap of a page
  - `web-design`: the look, where CSS goes, accessibility, checking at desktop and phone width
- `.claude/agents/<name>.md`: subagents
- `.claude/settings.json`: shared settings; `.claude/settings.local.json` is personal and ignored

`AGENTS.md` in the repository root is for other assistants (Codex, Cursor, Copilot …): it only
points to `.claude/`, so the instructions stay in one place. `agentRules: false` in
`cms/next.config.ts` stops `next dev` from writing a second `AGENTS.md` into `cms/`. Start Claude
Code in the repository root.
