// Generate an Astro page from a downloaded live Webflow page (Partners for Pets replica).
//
//   node scripts/webflow-replica/gen-page.mjs <live.html> <src/pages/route.astro> [--chrome=none]
//
// - Ports everything in <body> between the shared header and footer (those come
//   from BaseLayout: Header.astro / Footer.astro). --chrome=none keeps the page's
//   own header/footer inline (the landing page has its own variants).
// - IX2 interactions → data-ix* attributes (ix.mjs), images local, the practice
//   phone/email from site.ts (port.mjs).
// - Native Webflow forms → their Gravity Forms replacements (gf-forms.mjs);
//   Gravity Forms embeds already on the live page → <GfEmbed>.
// - <title>, meta description, a non-default og:image and the page's own
//   JSON-LD / conversion-tracking scripts (Webflow page custom code) are kept.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fixWhitespace } from "./fix-ws.mjs";
import { markIx } from "./ix.mjs";
import { swapForms } from "./gf-forms.mjs";

const [, , src, out] = process.argv;
const opt = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const ownChrome = opt("chrome") === "none";
let html = fs.readFileSync(src, "utf8");
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1"));
const home = fs.readFileSync(path.join(here, "../../client-docs/live/home.html"), "utf8");

// Page custom code: inline scripts that aren't site-wide (not on the homepage)
// and aren't Webflow's own (w-json lightbox data) — JSON-LD and gtag conversions.
// (The homepage itself is compared with nothing, so its own JSON-LD is kept.)
const siteWide = new Set(html === home ? [] : [...home.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1].trim()));
const pageScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
  .filter(([, attrs, code]) => code.trim() && !/w-json|src=/.test(attrs) && !siteWide.has(code.trim()) && /ld\+json|gtag\(/.test(attrs + code))
  // set:html keeps the code byte-for-byte (Astro doesn't parse it)
  .map(([, attrs, code]) => `<script is:inline${/ld\+json/.test(attrs) ? ' type="application/ld+json"' : ""} set:html={${JSON.stringify(code.trim())}} />`);

html = markIx(html);
// Embeds whose script IS the content (the Cherry payment widget on the Cherry
// pages) are kept byte-for-byte: port.mjs drops <script>s, so swap each for a
// text marker first and put the raw code back as <Fragment set:html> after.
const raw = [];
html = html.replace(/(<div class="w-embed w-script">)(<!-- CHERRY WIDGET BEGIN -->[\s\S]*?<!-- CHERRY WIDGET END -->)(<\/div>)/g, (m, a, code, b) => `${a}__RAW_${raw.push(code) - 1}__${b}`);
html = html.replace(/<form id="([^"]*)"/g, '<form data-mailto-form id="$1"');

const meta = (re) => (html.match(re)?.[1] ?? "").replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const title = meta(/<title>([^<]*)<\/title>/);
// (kept as live: each location's pages name their own number)
const desc = meta(/<meta content="([^"]*)" name="description"/);
const bodyClass = html.match(/<body class="([^"]*)"/)?.[1];
const tmp = path.join(os.tmpdir(), `gen-${process.pid}.html`);
fs.writeFileSync(tmp, html);
// Live pages: body > [.header, .content (the page itself), .footer (with the
// callbar and fixed widgets)]. The page is .content's children; BaseLayout
// renders the wrapper as <main class="content">. Some CMS template pages
// (Services Categories) have no .content: their sections sit right in <body>
// between .header and .footer. --bare (the 404): the whole body, no chrome.
const bare = process.argv.includes("--bare");
const hasContent = !bare && !ownChrome && html.includes('<div class="content">');
// Which live chrome: the Montgomery header's logo links to the Montgomery home.
const location = /<a href="\/montgomery\/home-vet-near-me"(?: aria-current="page")? class="brand w-nav-brand/.test(html) ? "montgomery" : "pike";
// Pages without the live IX2 "Header" page-scroll event keep the location bar open.
const ix2 = JSON.parse(fs.readFileSync(path.join(here, "../../client-docs/live/ix2.json"), "utf8"));
const pageId = html.match(/data-wf-page="([^"]+)"/)?.[1];
const headerScroll = Object.values(ix2.events).some((e) => e.eventTypeId === "PAGE_SCROLL" && e.action.config.actionListId === "a-20" && e.target.id === pageId);
// (the live Montgomery blog has its .footer INSIDE .content — cut it; BaseLayout renders the footer)
const portArgs = hasContent ? ["content", "--stop=footer"] : ownChrome || bare ? ["body"] : ["body", "--stop=header,footer"];
let body = execFileSync(process.execPath, [path.join(here, "port.mjs"), tmp, ...portArgs], { encoding: "utf8", maxBuffer: 64e6 });
fs.unlinkSync(tmp);
body = fixWhitespace(body)
  .replace(/\n?<!-- SHARED:(.+?) -->\n?/g, "\n")
  // site-wide footer custom code (BaseLayout has the Cherry widget)
  .replace(/<link href="https:\/\/fonts\.googleapis\.com\/css2\?family=Playfair[^>]*\/>/g, "")
  .replace(/<div id="floatingEstimator"><\/div>/g, "")
  .replace(/<!-- CHERRY WIDGET BEGIN -->\s*<!-- CHERRY WIDGET END -->/g, "")
  .replace(/__RAW_(\d+)__/g, (m, i) => `<Fragment set:html={${JSON.stringify(raw[+i])}} />`)
  .replace(/<iframe src="(?:https:)?\/\/onboarding\.apexveterinarymarketing\.com\/gfembed\/\?f=(\d+)" width="100%" height="(\d+)" frameBorder="0" class="gfiframe"><\/iframe>/g,
    (m, id, h) => `<GfEmbed id={${id}} title={${JSON.stringify(title.split(/ [|I] /)[0].trim())}} height={${h}} />`)
  .replace(/><(?=div|section|a |h[1-6]|p[ >]|img|form|nav|ul|figure|iframe)/g, ">\n<")
  .trim();
// Webflow forms → their Gravity Forms replacements (gf-forms.mjs: 1099 / 1100)
[body] = swapForms(body);
// A page's own navbar (--chrome=none) gets the same IX2 header scroll fade
// ("Header Menu Animation 2") as the shared Header.
if (ownChrome) body = body.replace(/<nav class="navbar ([^"]*)">/, '<nav class="navbar $1" data-header data-header-scroll>');

const og = meta(/<meta content="([^"]*)" property="og:image"/);
let ogLine = "";
if (og && !og.includes("62fa4d35ed31ce5e2473e151_Open%20Graph%20Partners%20For%20Pets.png")) ogLine = `\n  ogImage="/images/site/${decodeURIComponent(og.replace(/^.*\/[0-9a-f]+_/, ""))}"`;
const js = (s) => JSON.stringify(s);
const rel = (to) => path.relative(path.dirname(out), to).split(path.sep).join("/");
const usesTel = body.includes("{tel}");
const usesMont = /\{mont(Tel|\.)/.test(body); // Montgomery's own number (src/data/montgomery.ts)
const usesMail = body.includes("{mailto}");
const usesSite = usesTel || usesMail || body.includes("site.");
const front = [
  `// ${title} — exact replica of the live page ${path.basename(src)}`,
  "// (generated by scripts/webflow-replica/gen-page.mjs; class names are the Webflow ones).",
  `import BaseLayout from "${rel("src/layouts/BaseLayout.astro")}";`,
  body.includes("<GfEmbed ") && `import GfEmbed from "${rel("src/components/GfEmbed.astro")}";`,
  usesSite && `import { getSiteInfo } from "${rel("src/lib/data/site")}";`,
  usesMont && `import { montgomeryInfo as mont } from "${rel("src/data/montgomery")}";`,
  (usesTel || usesMont) && `import { phoneHref } from "${rel("src/lib/utils/phone")}";`,
  usesSite && "\nconst site = await getSiteInfo();",
  usesTel && "const tel = phoneHref(site);",
  usesMont && "const montTel = phoneHref(mont);",
  usesMail && "const mailto = `mailto:${site.email}`;",
].filter(Boolean).join("\n");
const props = [
  bodyClass && `bodyClass=${js(bodyClass)}`,
  `title={${js(title)}}`,
  `titleTemplate="full"`,
  `description={${js(desc)}}`,
  body.includes("elfsight-app-") && "elfsight",
  ownChrome && "footer={false}",
  hasContent && `contentClass="content"`,
  location === "montgomery" && `location="montgomery"`,
  bare && "bare",
  !bare && !headerScroll && "headerScroll={false}",
].filter(Boolean).join(" ");
const astro = `---
${front}
---

<BaseLayout ${props}${ogLine}>
${ownChrome ? '<Fragment slot="header" />\n' : ""}${pageScripts.length ? `<Fragment slot="head">\n${pageScripts.join("\n")}\n</Fragment>\n` : ""}${body}
</BaseLayout>
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, astro);
console.log(out, "og:", og ? og.split("_").pop() : "-", "scripts:", pageScripts.length);
