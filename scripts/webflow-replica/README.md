# Webflow replica tooling (Partners for Pets)

This site is an exact replica of the client's live Webflow build
(partnersforpetsal.com, Webflow site 62f1c781e6b906a2d5b39386 — an older
V2-family agency vet template). These scripts port live pages. Working files
(live HTML, CSS, IX2 data, ported samples) live in the gitignored `client-docs/`;
the CMS dumps (Webflow MCP `list_collection_items`) in `.wf/` (excluded via
.git/info/exclude).

Partners for Pets specifics:
- Two locations, two chrome variants: Pike Road (Header/Footer.astro) and
  Montgomery (HeaderMontgomery/FooterMontgomery.astro, the /montgomery/* and
  /services-montgomery/* pages). BaseLayout `location="montgomery"` picks it.
- Live markup: body > [.header, .content (the page), .footer]. The .footer also
  holds the callbar, the "How Did We Do?" widget, the hidden popup modal, the
  pharmacy buttons and (Pike Road only) the floating Google reviews badge.
  Services Categories pages have no .content (gen-page ports body minus chrome).
- One practice number everywhere (Webflow Practice Information): shown
  (334) 218-4500, every tel: dials +13344215170 (site.ts). port.mjs / import-cms.mjs map both live
  location numbers (and the live 218-4517 typo) to it.
- The header's location bar (.navbar-slidein-2) slides in on scroll (IX2 "Header")
  only on pages that have that live event; others pass headerScroll={false}
  (new-client forms, Cherry pages, Montgomery services) and show it open.
- Requested deviation from live: footer About Us = "Meet The Team", "How'd We Do?"
  (gen-chrome.mjs override).

Styles: the live site serves ONE shared stylesheet. Its framework part (normalize +
`.w-*` widgets + the "Custom Icons" font, up to `:root {`) is `public/css/webflow.css`,
served unchanged (font self-hosted at /fonts/custom-icons.ttf); the site part becomes
`src/styles/site-webflow.css`:

1. Download the live `partners-for-pets.shared.*.css` (linked in every page's `<head>`),
   prettify it, split it at `:root {`.
2. `node scripts/webflow-replica/convert-css.mjs site.part.css site.conv.css extra-tokens.txt`
   — colors → tokens (the live Base variables = tokens.css Tier 1; other literals →
   `--wf-<hex>`), durations/easings → `--motion-*`, `#w-node-*` → `.w-node-*`,
   CDN images → `/images/site/<file>`.
3. Replace `src/styles/site-webflow.css` with the output, keeping its first-line comment.

Pages (live downloads in client-docs/live/pages/, "/" → "_"):

- `node scripts/webflow-replica/gen-all.mjs` ports every static page with
  `gen-page.mjs` (images local, phone/email from site.ts, IX2 as `data-ix*`
  attributes via ix.mjs, Webflow forms → their Gravity Forms (gf-forms.mjs:
  1098 review popup, 1099 General Information Request, 1100 Montgomery
  Appointment Request), live Gravity Forms embeds → `<GfEmbed>`, the Cherry page widget kept
  verbatim, title/description/og:image, chrome variant, header scroll).
  `gen-page.mjs <live.html> <out.astro> --bare` = the 404 (no chrome).
- `node scripts/webflow-replica/splice-blog-lists.mjs` builds /blog and
  /montgomery/blog-montgomery from their ported samples (client-docs/samples/),
  swapping the live list for `<WfPagedList>` (?3466fc2e_page=N).
- CMS templates are hand-written from ported samples (client-docs/samples/):
  services/[slug], services-montgomery/[slug], services-categories/[slug],
  doctors/[slug], staff/[slug], blog/[slug], blog-categories/[slug]
  (?7df88851_page=N). Live sort rules: service sidebars oldest created first,
  header menus newest first, category lists by name, /blog by Date (posts with no
  Date last), blog categories newest created first; the post date is the Date
  field, else Published On.
- /search is NEW (live has none): page header + Webflow search markup over
  /search-index.json (astro.config.mjs writes it after each build).
- `node scripts/webflow-replica/gen-chrome.mjs` regenerates both header/footer pairs.
- `node scripts/webflow-replica/dl-images.mjs <live.html|live.css> …` downloads every
  `/images/site/<file>` that src/ references (image-map.json = file → CDN URL).
- `node scripts/webflow-replica/import-cms.mjs .wf` imports the CMS dumps (only
  items with a lastPublished date — live — and not archived; see its header).
- `node scripts/webflow-replica/extract-ix2.mjs <bundle.js> client-docs/live/ix2.json`
  parses the live IX2 data statically (@babel/parser, no eval); `ix.mjs
  client-docs/live/ix2.json` rebuilds ix-map.json from it.
- `compare-harness.js` is the side-by-side layout diff: on the local dev server
  `await import("/scripts/webflow-replica/compare-harness.js")`, then
  `__H.go(path, "https://partnersforpetsal.com")` (one page, 1920 + 390) or
  `__H.goMany(paths, origin, mobilePaths)`; on the live page split the hash at
  "#data=" BEFORE decoding, eval the "#src=" part, then `__H.diff()` / `__H.diffMany()`.

Runtime: `NavRuntime.astro` (w-nav, click dropdowns incl. nested, w--current) and
`WebflowInteractions.astro` (entrances, header location bar on scroll, popup modal
close, FAQ accordions with the live close-all quirk, lightbox, review widget,
Google reviews badge, Gravity Forms auto-height) replace webflow.js
+ IX2; hover states (hero columns, gallery) are CSS in styles/site.css.
