---
name: architecture
description: >
  Decide where new or changed code goes in Tripnjungle (cms/src layers, extension points) and keep
  the design clean (SOLID, extend by adding). Use before writing a new feature, a new kind of
  something (section, page, music service, announcement, payment event), a new file or folder, or
  when a change needs an `if` on a kind, touches several layers, or the user asks about structure,
  refactoring or clean code.
---

# Architecture

The full picture is in `docs/ARCHITECTURE.md` (layers, extension points, folder map, "Where do I
change what?"). Read the parts you need; this skill is the procedure.

## 1. Is it a new kind of something?

Check the extension points first (`docs/ARCHITECTURE.md` → Extension points): `SECTIONS`,
`SITEMAP_SOURCES`, `COMING_UP_SOURCES` + `PRIORITY`, `MEDIA_LOCK_SOURCES`, `MUSIC_PROVIDERS`,
webhook `HANDLERS`, `PaymentProvider`.

- Yes, a list exists: add one entry. The code that uses the list must not change.
- You need an `if (kind === …)` somewhere else: the list entry is missing a property. Add the
  property to the entry type, not the `if`.
- A new kind of thing with two or more members and no list yet: propose a list (type + array in the
  lowest layer that knows the kind), and ask the user before introducing it.

## 2. Which layer?

Ask what the code needs:

| It needs | Layer (in `cms/src/`) |
| --- | --- |
| nothing about the site (escaping, text, dates, HTTP helpers) | `shared/` |
| only its arguments (rules, prices, visibility, formats) | `domain/` – pure, unit tested |
| the database, Stripe, SMTP or files (gets `payload` passed in) | `services/` |
| Payload config, collections, hooks, access, admin components | `backend/` |
| HTML, templates, SEO values or a `Response` for visitors | `web/` |
| a URL (route handler): only wires the layers together | `app/` |

Imports only go down the table (`app` may use all). `tests/unit/architecture.test.ts` fails on an
import the other way: move the shared piece down instead of loosening the rule. `shared/` and
`domain/` never import `payload`, `fs`, `sharp`, `stripe` at runtime.

The browser side (`cms/public/js/`) is separate: ES modules, one entry per page in `pages/`, shared
modules only export. Values the server knows go through `src/web/browser-config.ts`.

## 3. Design checks before you write

- **One job per file and function**; every file starts with a short comment on its job.
- **Reuse the shared helpers** listed in `docs/CONTRIBUTING.md` → Code conventions before writing a
  new one; search with Grep first (`serverUrl`, `json`, `isSlug`, `html`, `findPublicExhibitions` …).
- **Pass dependencies in** (`payload`, a provider) instead of reaching for globals, so the code can
  be tested.
- **The browser gets page formats, never Payload documents** (`src/web/public-api.ts`).
- Names say what something is in the site's words (exhibition, section, print), not how it is built.
- No new package or external service without asking the user.

## 4. Prove it

- A rule in `domain/` → a unit test in `cms/tests/unit/`.
- Access, hooks, data → a check in `cms/scripts/access/` (positive and negative).
- Visible pages → `npm run test:pages`; a refactoring must not change any snapshot.
- Update `docs/ARCHITECTURE.md` when a layer, list or folder is added, in the same commit.

## When reviewing a structure question

Answer with: the layer, the file (existing or new path), the list it extends (if any), the test that
proves it. If two layers seem possible, choose the lower one and say why.
