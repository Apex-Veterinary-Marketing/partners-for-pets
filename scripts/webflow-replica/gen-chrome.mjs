// Generate the shared headers and footers from downloaded live pages
// (Partners for Pets replica). The live site has TWO chrome variants:
//   Pike Road  (/, /services/*, /blog/*, …)  → Header.astro / Footer.astro
//   Montgomery (/montgomery/*, /services-montgomery/*) → HeaderMontgomery.astro /
//              FooterMontgomery.astro (links to the Montgomery pages and services)
// BaseLayout picks one with location="pike" | "montgomery".
// Same transforms as every ported page (port.mjs), plus the hooks NavRuntime.astro
// needs (data-header, data-nav-*), the w-nav overlay webflow.js appends, and the
// IX2 header hook for WebflowInteractions.
//
//   node scripts/webflow-replica/gen-chrome.mjs
//     (reads client-docs/live/pages/index.html and montgomery_home-vet-near-me.html)
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fixWhitespace } from "./fix-ws.mjs";
import { markIx } from "./ix.mjs";
import { swapForms } from "./gf-forms.mjs";
import os from "node:os";

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1"));
const nl = (s) => s.replace(/><(?=div|nav|a |img|p[ >]|section)/g, ">\n<");

function chrome(src) {
  // IX2 entrance attributes first (same as gen-page), then port.
  const tmp = path.join(os.tmpdir(), `chrome-${process.pid}.html`);
  fs.writeFileSync(tmp, markIx(fs.readFileSync(src, "utf8")));
  const port = (cls) => execFileSync(process.execPath, [path.join(here, "port.mjs"), tmp, cls, "--outer-all"], { encoding: "utf8", maxBuffer: 64e6 });
  // Header: .header > [GTM noscript embed (BaseLayout has the noscript),
  // .navbar w-nav > [.navbar-container, .navbar-slidein-2 (location switcher, IX2 "Header")]].
  let header = port("header")
    // data-header-scroll (the IX2 "Header" scroll animation of the location bar) only on
    // pages that have that live event — BaseLayout passes headerScroll={false} otherwise.
    .replace(/<div class="header">/, '<div class="header" data-header data-header-scroll={scroll ? "" : undefined}>')
    .replace(/<div class="w-embed w-iframe">[\s\S]*?<\/div>/, "")
    .replace(/ data-animation="default" data-collapse="medium" data-duration="400" data-easing="ease" data-easing2="ease" role="banner" class="navbar w-nav">/, ' data-collapse="medium" role="banner" class="navbar w-nav">')
    .replace(/<nav role="navigation" class="nav-menu w-nav-menu">/, '<nav role="navigation" class="nav-menu w-nav-menu" data-nav-menu>')
    .replace(/<div class="menu-button w-nav-button">/, '<div class="menu-button w-nav-button" role="button" tabindex="0" aria-label="menu" aria-expanded="false" data-nav-button>')
    .replace(/<div class="([^"]*)w-dropdown-toggle">/g, '<div class="$1w-dropdown-toggle" role="button" tabindex="0" aria-haspopup="menu" aria-expanded="false">')
    .replace(/w-icon-dropdown-toggle"><\/div>/g, 'w-icon-dropdown-toggle" aria-hidden="true"></div>')
    .replace(/ data-(?:hover|delay)="[^"]*"/g, "")
    .replace(/ aria-current="page"/g, "")
    .replace(/ w--current"/g, '"');
  // the w-nav overlay is the navbar's last child (after .navbar-slidein-2)
  header = header.replace(/<\/div><\/div>\s*$/, '<div class="w-nav-overlay" data-nav-overlay></div></div></div>');
  for (const k of ["data-nav-overlay", "data-nav-button", "data-nav-menu", "data-header data-header-scroll={"]) if (!header.includes(k)) throw new Error(`${src}: header hook missing: ${k}`);

  // Footer: the live .footer symbol, which also holds the phone callbar, the
  // (hidden) old reviews badge, the "How Did We Do?" widget, the (hidden) popup
  // modal, the three floating pharmacy buttons (phone widths) and the floating
  // Google reviews badge.
  let footer = port("footer").replace(/ aria-current="page"/g, "").replace(/ w--current"/g, '"');
  // Requested change vs live (2026-11-20): the About Us column lists only
  // "Meet The Team" and "How'd We Do?" (no Photo Gallery), in title case.
  const about = /<a href="([^"]*)" class="footer-link">Meet the Team<\/a><a href="[^"]*" class="footer-link">Photo Gallery<\/a><a href="#" class="footer-link rm-trigger">How&#x27;d we do\?<\/a>/;
  if (!about.test(footer)) throw new Error(`${src}: footer About Us links changed on live — recheck the override`);
  footer = footer.replace(about, '<a href="$1" class="footer-link">Meet The Team</a><a href="#" class="footer-link rm-trigger">How&#x27;d We Do?</a>');
  // the live embed's script fills #reviews-container (WebflowInteractions).
  // Only the Pike Road footer has the floating Google reviews badge.
  footer = footer.replace(/<div id="reviews-container">\s*<\/div>/, '<div id="reviews-container" data-gmb-id={site.googleWidgetId}></div>');
  if (src.endsWith("index.html") && !footer.includes("data-gmb-id")) throw new Error(`${src}: reviews container not found`);
  fs.unlinkSync(tmp);
  // the popup's "What Can We Improve?" Webflow form → Gravity Form 1098 (gf-forms.mjs)
  const [swapped, forms] = swapForms(fixWhitespace(footer));
  if (forms !== 1) throw new Error(`${src}: expected the one review-popup form, found ${forms}`);
  return { header: nl(fixWhitespace(header)), footer: nl(swapped) };
}

// Montgomery's own number (src/data/montgomery.ts) where the live element shows it
const montFront = (body) => /\{mont(Tel|\.)/.test(body) ? ['import { montgomeryInfo as mont } from "../data/montgomery";\n', "const montTel = phoneHref(mont);\n"] : ["", ""];
const front = (doc, body) => `---
${doc}
import { getSiteInfo } from "../lib/data/site";
${montFront(body)[0]}import { phoneHref } from "../lib/utils/phone";

const site = await getSiteInfo();
const tel = phoneHref(site);
${montFront(body)[1]}// scroll=false: this page has no live IX2 "Header" event, so the location bar stays open.
const { scroll = true } = Astro.props;
---
`;
// footers embed the review popup's Gravity Form
const write = (file, doc, body) => fs.writeFileSync(`src/components/${file}`, front(doc, body).replace("import { getSiteInfo }", body.includes("<GfEmbed ") ? 'import GfEmbed from "./GfEmbed.astro";\nimport { getSiteInfo }' : "import { getSiteInfo }") + "\n" + body + "\n");
const GEN = "// Markup and class names are the Webflow ones 1:1 (styles: styles/site-webflow.css).\n// Generated by scripts/webflow-replica/gen-chrome.mjs. Behaviour: NavRuntime.astro\n// (w-nav, dropdowns, w--current) and WebflowInteractions.astro (IX2 header scroll).";

const pike = chrome("client-docs/live/pages/index.html");
write("Header.astro", `// Sitewide header (Pike Road pages): exact replica of the live partnersforpetsal.com
// Webflow header (.header > .navbar: logo, About / Services (nested Dental Care,
// Surgery, Orthopedic Surgery) / For Pet Owners dropdowns, Contact, online-pharmacy
// and call buttons; then the .navbar-slidein-2 location switcher that slides in on scroll).
${GEN}`, pike.header);
write("Footer.astro", `// Sitewide footer (Pike Road pages): exact replica of the live partnersforpetsal.com
// Webflow footer and the fixed widgets inside it — link columns, social icons,
// signature, phone callbar, "How Did We Do?" review widget, the (hidden) popup
// modal, pharmacy buttons and the floating Google reviews badge.
${GEN}`, pike.footer);

const mont = chrome("client-docs/live/pages/montgomery_home-vet-near-me.html");
write("HeaderMontgomery.astro", `// Header of the Montgomery location's pages (/montgomery/*, /services-montgomery/*):
// the live Montgomery variant of the Webflow header (logo → Montgomery home, team /
// gallery / services links to the Montgomery pages and the Services Montgomery list).
${GEN}`, mont.header);
write("FooterMontgomery.astro", `// Footer of the Montgomery location's pages: the live Montgomery variant of the
// Webflow footer (Montgomery team / services links, same widgets as Footer.astro).
${GEN}`, mont.footer);
console.log("ok");
