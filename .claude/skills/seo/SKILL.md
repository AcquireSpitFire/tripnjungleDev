---
name: seo
description: >
  Search engine and social sharing quality of the Tripnjungle pages: titles, descriptions,
  canonical, robots, Open Graph images, JSON-LD (exhibitions, events, artists), sitemap, robots.txt,
  noindex rules, page speed basics. Use when adding or changing a public page, route, template,
  section or what a page shows, when touching src/web/seo.ts, src/services/sitemap.ts or the
  robots route, and when the user asks about Google, rankings, previews or sharing.
---

# SEO

Where it lives (`cms/`): meta tags in `src/web/templates/partials/head.html`, values from the route
(`src/app/**/route.ts`) and `src/web/page.ts` / `src/web/static-page.ts`, JSON-LD in
`src/web/seo.ts`, sitemap in `src/services/sitemap.ts` (`SITEMAP_SOURCES`), robots in
`src/app/robots.txt/route.ts`. Checks: `scripts/access/seo.ts` and the page snapshots.

## Every public page

- [ ] `title`: unique, the page's subject first, site name after (`<subject> – Tripnjungle`), ≤ 60
      characters where possible.
- [ ] `description`: 120–160 characters, says what the visitor finds; from content, not a fixed
      text shared by many pages.
- [ ] `canonical`: absolute, built from `serverUrl()`, one address per page (no query strings).
- [ ] `robots`: `index, follow` only for public content. Locked → `noindex, follow`; link-only →
      `noindex, nofollow`; cart, order and error pages → `noindex`.
- [ ] Open Graph: `ogImage` from a public image (`mediaOgImage`), with alt text; never a locked one.
- [ ] One `<h1>`, headings in order; images with meaningful `alt` (exhibition and artist names).
- [ ] JSON-LD where it fits (`ExhibitionEvent` / `Event`, `Person` for artists), via
      `jsonLdScript`, and only with data visitors may see.

## Site-wide

- New kind of page → a source in `SITEMAP_SOURCES` (with `section:` when it belongs to a section,
  so a hidden section drops out of the sitemap). Only indexable pages belong in the sitemap.
- `robots.txt` keeps `/api/public/` and `/api/media/file/` open (search engines render the pages
  with them); a page that should not be indexed gets `noindex`, not a `Disallow`.
- Old addresses get a permanent redirect (`next.config.ts` → `redirects`), never a 404.
- Speed: images through `src/web/image-html.ts` (srcset, sizes, `decoding="async"`, lazy below the
  fold); CSS and JS are versioned and cached a year – do not add render-blocking third-party files.

## Prove it

- Add or extend checks in `scripts/access/seo.ts` (robots, sitemap entries, titles, JSON-LD, nothing
  hidden leaks).
- New page → a request in `scripts/pages/requests.ts`; intended changes →
  `npm run test:pages -- --update` and read the snapshot diff.
- After deploy (by the user): Google Search Console (URL inspection, sitemap), the Rich Results Test
  for JSON-LD, and a share preview (e.g. a messenger) for Open Graph.
