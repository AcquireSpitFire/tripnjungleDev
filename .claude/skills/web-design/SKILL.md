---
name: web-design
description: >
  Design and front-end help for the Tripnjungle website: layout, CSS, templates, typography, the
  black minimal look, phones, accessibility, motion. Use when changing how a page looks, adding a
  page, component or CSS rule, touching cms/public/css, cms/src/web/templates or the HTML built in
  cms/src/web, and when the user asks for design ideas, a review of the look, or help on mobile.
---

# Web design

The site is a gallery: the photos and videos are the content, the page stays out of their way.
Structure of the styles: `docs/ARCHITECTURE.md` → Styles; templates: `cms/src/web/templates/`.

## The look (keep it)

- Black background, light grey text, muted grey for secondary text and links; variables in
  `:root` of `public/css/base.css` (`--bg`, `--text`, `--muted`, `--frame`, `--gap`, `--page-pad`,
  `--media-ratio: 3 / 2`). Use the variables; add a new one there instead of a raw value used twice.
- System font stack, normal weights, small size steps. No web fonts or icon fonts without asking
  (they cost speed and need a CSP change).
- Media in one aspect ratio, framed by `--frame`; no shadows, gradients or rounded cards.
- Suggest changes in this spirit; for a different direction, show it as a proposal first.

## Where CSS goes

- One file per area in `public/css/`, linked in a fixed order in `partials/head.html` and listed
  at the top of `base.css`. Put a rule into the file of its area; a new area gets a new file in
  both lists, at the place where its overrides belong.
- What differs on phones goes into `phone.css` (`@media (max-width: 600px)`) for the files before
  it; later files keep their own phone rules.
- Class names: `area_part_variant` with underscores (`shop_button_primary`, `viewer_close`).
- No `style="…"` attributes and no `<style>` blocks: the CSP (`style-src 'self'`) blocks them.
  Browser modules switch classes; `element.style` only for values computed while animating.

## Markup

- Templates: real elements (`<button>` for actions, `<a>` for navigation), one `<h1>`, headings in
  order, `<main>`, `<nav>`, `<footer>` from the partials.
- Images through `src/web/image-html.ts` / `public/js/elements.js` (srcset, sizes, `alt`, lazy
  below the fold, width and height or the ratio so nothing jumps while loading).

## Accessibility (part of the design, not an extra)

- Contrast at least 4.5:1 for text (WCAG AA); `--muted` on black is for secondary text only.
- Every interactive element has a visible `:focus-visible` style (as in `base.css`, `shop.css`).
- Touch targets at least 44×44 px on phones.
- Motion: anything that moves or fades also gets `@media (prefers-reduced-motion: reduce)`.
- Controls without text get `aria-label`; dialogs and the fullscreen view close with Escape.

## Check it

- Look at the page at 1280 px and 390 px wide (desktop and phone), with a production build
  (`npm run build`, `npx next start`). Use a headless browser if one is available, otherwise ask
  the user to look; do not add Playwright or another package without asking.
- Keyboard only: Tab through the page, every focus visible, Escape closes overlays.
- No errors in the browser console; `npm run test:pages` for the HTML (`-- --update` after an
  intended change, then read the diff).
- Describe the change for the user with before/after screenshots when you can make them.
