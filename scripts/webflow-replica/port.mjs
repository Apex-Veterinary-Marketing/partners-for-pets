// Port a section of a live Webflow page into Astro markup (Partners for Pets replica).
//
//   node scripts/webflow-replica/port.mjs page.html "<start-class>" [--all] > fragment.astro
//
// Takes the children of the first element whose class list starts with
// <start-class> (e.g. "content") and prints them as Astro markup:
//   - scripts/styles, Webflow-only attributes and w-condition-invisible
//     elements (CMS conditions that are off) are dropped
//   - CDN images → /images/site/<file> (download them with the dl script)
//   - #w-node-* ids → .w-node-* classes (site-webflow.css uses classes)
//   - Webflow lightbox JSON → href + data-lightbox (WebflowInteractions.astro)
//   - absolute https://(www.)partnersforpetsal.com links → root-relative
//   - the practice tel: link, mailto and the displayed phone number/email → {tel} / {site.phoneNumber},
//     so every call link dials the tracking number from site.ts
//   - `{` `}` in text are escaped for Astro
// Sections marked with --stop=<class,class> are replaced by a comment so the
// page can render the shared component there instead.
import fs from "node:fs";
const { parse, renderSync, ELEMENT_NODE, TEXT_NODE } = await import(new URL("../../node_modules/ultrahtml/dist/index.js", import.meta.url).href);

const [, , file, start, ...rest] = process.argv;
const stops = (rest.find((a) => a.startsWith("--stop=")) || "--stop=").slice(7).split(",").filter(Boolean);
const doc = parse(fs.readFileSync(file, "utf8"));
const cls = (n) => n.attributes?.class || "";
// --outer-all: print every matching element itself (not just the first one's
// children) — used for pages whose navbar differs from the shared Header.
const outerAll = rest.includes("--outer-all");
const found = [];
(function find(n) { if (found.length && !outerAll) return; if (n.type === ELEMENT_NODE && (start === "body" ? n.name === "body" : cls(n) === start || cls(n).startsWith(start + " "))) { found.push(n); return; } (n.children || []).forEach(find); })(doc);
if (!found.length) throw new Error(`no element with class "${start}"`);
const root = outerAll ? { type: 0, children: found } : found[0];

// Two locations, two Webflow records (client, 2026-12-01: Montgomery keeps its
// own number and tracking). Each element keeps the location the live site
// gives it — e.g. the Montgomery header shows Montgomery's number, while the
// callbar dials Pike Road's tracking number on every page:
//   Pike Road  (Practice Information)       (334) 218-4500 → site.ts       {site.phoneNumber} / {tel}
//   Montgomery (Practice Info- Montgomery)  (334) 264-2414 → montgomery.ts {mont.phoneNumber} / {montTel}
// Montgomery call links are marked data-tel-external so check:links keeps
// site.ts's tracking number as the site's main one.
const PIKE_TELS = ["tel:+13344215170", "tel:+13342184500"];
const MONT_TELS = ["tel:+13343669961", "tel:+13342642414"];
const PIKE_PHONE = /\(?334\)?[\s.-]*218[\s.-]*4500/g;
const MONT_PHONE = /\(?334\)?[\s.-]*264[\s.-]*2414/g;
const EMAIL = "__no_email_on_live_site__"; // the live site publishes no practice email
const local = (u) => {
  // (background-video URLs encode the folder slash as %2F)
  const m = u.replace(/(website-files\.com\/[0-9a-f]+)%2F/, "$1/").match(/^https:\/\/(?:cdn\.prod\.website-files\.com|uploads-ssl\.webflow\.com)\/[0-9a-f]+\/[0-9a-f]+_(.+)$/);
  // fully decoded (CMS image names are often double-encoded: %2520)
  let name = m && m[1]; if (name) for (let i = 0; i < 3 && /%[0-9A-Fa-f]{2}/.test(name); i++) name = decodeURIComponent(name);
  return m ? `/images/site/${name}` : u;
};
let lightboxN = 0;
function clean(n) {
  if (!n.children) return;
  n.children = n.children.filter((c) => {
    if (c.type === TEXT_NODE) {
      c.value = c.value.replace(/\{/g, "&#123;").replace(/\}/g, "&#125;").replace(PIKE_PHONE, "{site.phoneNumber}").replace(MONT_PHONE, "{mont.phoneNumber}").split(EMAIL).join("{site.email}");
      return true;
    }
    if (c.type !== ELEMENT_NODE) return true;
    const a = c.attributes || {};
    if (/\bw-condition-invisible\b/.test(cls(c))) return false;
    if (["style", "noscript"].includes(c.name)) return false;
    if (c.name === "script") return false; // w-json handled by the parent lightbox below
    // stop selectors: "class" (class list starts with it), "#id", or ">class"
    // (an element whose first element child's class list starts with it)
    const firstKid = (c.children || []).find((k) => k.type === ELEMENT_NODE);
    const s = stops.find((x) =>
      x.startsWith("#") ? a.id === x.slice(1)
      : x.startsWith(">") ? !!firstKid && (cls(firstKid) === x.slice(1) || cls(firstKid).startsWith(x.slice(1) + " ")) && !cls(c)
      : cls(c) === x || cls(c).startsWith(x + " "));
    if (s) { c.name = "__stop"; c.attributes = { name: s }; c.children = []; return true; }
    const turnstile = c.name === "form" && a["data-turnstile-sitekey"];
    for (const k of Object.keys(a)) if (/^(data-w-id|srcset|sizes|data-wf-[a-z-]+|data-w-[a-z-]+|data-turnstile-sitekey)$/.test(k)) delete a[k];
    // IX2 initial inline states that styles/site.css + WebflowInteractions own:
    // the hover lines' 20% width, and the "Gradient background scroll into view"
    // CTA (section-cta-2 → data-ix-cta) parts.
    if (/^(color-line|color-line-services)$/.test(cls(c)) && /^width:\s*20%;?$/.test(a.style || "")) delete a.style;
    if (/^(cta-title-2|cta-left-2|background-fill-2)\b/.test(cls(c))) delete a.style;
    if (/^section-cta-2\b/.test(cls(c))) a["data-ix-cta"] = "";
    // webflow.js appends an (empty) Cloudflare Turnstile box to forms that have a
    // site key — in grid forms it adds one row gap, so keep an empty box.
    if (turnstile) (c.children ||= []).push({ type: ELEMENT_NODE, name: "div", attributes: {}, children: [] });
    if (a.for !== undefined && c.name !== "label") delete a.for; // Webflow puts `for` on checkbox <span>s (invalid, no effect)
    if (a.rel !== undefined && !["a", "link"].includes(c.name)) delete a.rel; // a link block bound to an empty field renders as a <div rel>

    if (a.id?.startsWith("w-node-")) { a.class = `${a.class ? a.class + " " : ""}${a.id}`; delete a.id; }
    for (const k of ["src", "data-src", "data-poster-url", "poster"]) if (a[k]) a[k] = local(a[k]);
    if (a["data-video-urls"]) a["data-video-urls"] = a["data-video-urls"].split(",").map(local).join(",");
    if (a.style) a.style = a.style.replace(/https:\/\/cdn\.prod\.website-files\.com\/[0-9a-f]+(?:\/|%2F)[0-9a-f]+_([^&"')]+)/g, (_, f) => `/images/site/${decodeURIComponent(f)}`);
    if (a.href) {
      a.href = a.href.replace(/^https:\/\/(?:www\.)?partnersforpetsal\.com(?=\/|$)/, "") || "/";
      if (PIKE_TELS.includes(a.href)) a.href = "__TEL__";
      else if (MONT_TELS.includes(a.href)) { a.href = "__MTEL__"; a["data-tel-external"] = ""; }
      else if (a.href.startsWith("tel:")) a["data-tel-external"] = ""; // another organization's number (check:links skips it)
      if (a.href === "mailto:" + EMAIL) a.href = "__MAILTO__";
    }
    if (/\bw-lightbox\b/.test(cls(c))) {
      const json = (c.children || []).find((x) => x.name === "script");
      const raw = json && (json.children || []).map((t) => t.value).join("");
      const data = raw ? JSON.parse(raw) : { items: [] };
      if (data.items?.length) {
        a.href = local(data.items[0].url);
        a["data-lightbox"] = data.group || `lightbox-${++lightboxN}`;
      }
    }
    clean(c);
    return true;
  });
}
clean(root);
let out = (root.children || []).map((c) => renderSync(c)).join("");
out = out
  .replace(/<__stop name="([^"]+)"><\/__stop>/g, "\n<!-- SHARED:$1 -->\n")
  .replace(/href="__TEL__"/g, "href={tel}")
  .replace(/href="__MTEL__"/g, "href={montTel}")
  .replace(/href="__MAILTO__"/g, "href={mailto}")
  // Astro treats void-element syntax strictly; normalise self-closing tags.
  .replace(/<(img|br|input|hr|meta|link|source)([^>]*?)\s*\/?>/g, "<$1$2 />")
  // Webflow sliders → the WebflowInteractions slider runtime
  .replace(/class="slider w-slider"/g, 'class="slider w-slider" data-slider');
process.stdout.write(out);
