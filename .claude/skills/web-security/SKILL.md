---
name: web-security
description: >
  Security review and secure implementation for the Tripnjungle website and admin: access rules,
  what visitors may see, XSS in templates, CSRF on forms, CSP and headers, rate limits, uploads,
  secrets, the shop. Use before committing a change to routes, templates, collections, access,
  hooks, endpoints, browser scripts or next.config.ts, when adding a form, endpoint, upload type or
  external service, and when the user asks whether something is safe.
---

# Web security

`docs/CONTRIBUTING.md` → Security checklist holds the rules; this skill is how to check a change
against them. Security comes first: when a rule and a feature conflict, ask the user.

## 1. Find what the change exposes

```
git diff --stat <dev-branch>...HEAD
```

For each changed file ask: who can reach it (visitor, logged-in role, server only), with which
input, and what can it return or change?

## 2. Check by area

**Data visitors see** (`src/services/`, `src/web/`, `src/app/`, `src/web/public-api.ts`)
- Page content is loaded as a visitor (`findPublicExhibitions`, no `overrideAccess: true`).
- Nothing unpublished or locked reaches HTML, JSON-LD, the sitemap or `/api/public/` – not even an
  image address or a count. The API returns the page format, a new field added on purpose.
- `?preview` is the only place the login is used for page data; its answers are `private, no-store`.

**Access** (`src/backend/`)
- Roles only via `src/backend/access/roles.ts`; a new collection or field gets `access`.
- Server-only values use `serverOnly` / `hiddenServerOnly` and are written with
  `overrideAccess: true` by the server only.

**HTML / XSS** (`src/web/templates/`, `src/web/**/*.ts`, `public/js/`)
- `{{value}}` escapes; `{{{value}}}` only for HTML built with ``html`…` ``. No string-concatenated
  HTML, no `trustedHtml` with text from visitors or the admin.
- Browser modules write text with `textContent` / element creation, not `innerHTML` with data.
- URLs from data (links, players) are checked against an allow list (`MUSIC_PROVIDERS`, `isSlug`).

**Requests that change something**
- Shop forms go through `shopPost` (same origin, small JSON body); other POST routes check
  `isSameOrigin`.
- Endpoints that send e-mail, hold stock or check secrets get a limit in `src/proxy.ts`.
- Webhooks verify the signature before reading the body as trusted.

**Headers and CSP** (`next.config.ts`, `src/web/render-template.ts`)
- No inline scripts or styles in pages (`script-src` / `style-src 'self'`); a new third-party host
  goes into the CSP only via its list (`MUSIC_PROVIDERS`) and after asking the user.
- New file-serving routes get `Content-Security-Policy: sandbox; default-src 'none'` and correct
  caching (`private` when delivery depends on the login).

**Uploads and files**
- Only the MIME types in `src/backend/collections/Media.ts`; never SVG uploads.
- File names from requests are reduced with `path.basename` before joining a path.

**Secrets and dependencies**
- Secrets only from `.env` / Railway variables, never in code, logs, errors or commits.
- No new package without asking; never `npm audit fix --force`.

## 3. Prove it

- Every rule gets a check in `cms/scripts/access/` (may **and** may not). Break the rule once on
  purpose and see the check fail.
- Run `npm test`. For headers on a running build:
  `curl -sI http://localhost:3000/<path>` (CSP, X-Frame-Options, Cache-Control, X-Robots-Tag).

## 4. Report

List findings by severity: what is exposed, to whom, how to reproduce, the fix. Say plainly when
nothing was found and what was not checked (e.g. real Stripe, SMTP, Railway).
