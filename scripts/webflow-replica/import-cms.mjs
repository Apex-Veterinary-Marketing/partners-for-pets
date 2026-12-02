// Import the live Webflow CMS (Partners for Pets replica) into the content collections.
//
//   node scripts/webflow-replica/import-cms.mjs .wf
//
// .wf/ holds the Data API dumps (Webflow site 62f1c781e6b906a2d5b39386,
// partnersforpetsal.com — pulled with the Webflow MCP list_collection_items, items
// exactly as returned): services.json, services-montgomery.json, blogs.json, and
// small.json (one key per small collection: doctors, staff, services-categories,
// practice-social-links(-montgomery), blog-categories, practice-information(-montgomery)).
//
// Only items that are LIVE are imported: published at least once (lastPublished)
// and not archived. Webflow's isDraft flag is ignored on purpose: an item that was
// published and later set back to draft (Dr. Frank Aman, 2025-08-29) is still on
// the live site until the next publish.
//
// Practice Information (both locations) is not imported here: it lives in
// src/data/site.ts (Pike Road) and src/data/montgomery.ts.
//
// Images are downloaded into src/assets/<collection>/; rich text is kept verbatim
// except that tel: links to the practice dial site.ts's number (other numbers,
// e.g. the Montgomery location, are marked data-tel-external).
import fs from "node:fs";
import path from "node:path";

const [, , srcDir] = process.argv;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "../..");
const small = JSON.parse(fs.readFileSync(path.join(srcDir, "small.json"), "utf8"));
const FILES = { services: "services", "services-montgomery": "services-montgomery", blogs: "blogs" };
const load = (n) => (FILES[n] ? JSON.parse(fs.readFileSync(path.join(srcDir, `${FILES[n]}.json`), "utf8")) : small[n]).filter((i) => i.lastPublished && !i.isArchived);
// Two locations, two Webflow records (client, 2026-12-01): Pike Road (334) 218-4500
// dials its tracking number +13344215170 (site.ts); Montgomery (334) 264-2414 dials
// +13343669961 (montgomery.ts). Text is kept exactly as written in Webflow; only
// call links are corrected, each to its own location's tracking number.
const TEL = "tel:+13344215170";
const MONT_TEL = "tel:+13343669961";
const q = (s) => JSON.stringify(s ?? "");
async function download(url, dir, base) {
  const ext = (decodeURIComponent(url).match(/\.(jpe?g|png|webp|avif|gif|svg)$/i)?.[1] || "jpg").toLowerCase();
  const file = `${base}.${ext}`;
  const dest = path.join(root, "src/assets", dir, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!fs.existsSync(dest)) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    fs.writeFileSync(dest, Buffer.from(await r.arrayBuffer()));
  }
  return `../../assets/${dir}/${file}`;
}
// Rich text: practice tel: links dial site.ts's number; images on the Webflow
// CDN become /images/site/<file> (dl-images.mjs downloads them, pass it the
// collection dumps as sources).
const PIKE = /218\D*45(?:00|17)|421\D*5170/; // Pike Road (incl. the live typo 218-4517)
const MONT = /264\D*2414|366\D*9961/; // Montgomery
const fixTel = (html) => (html || "")
  // a live link typed as href="http://+13344215170" is a call link
  .replace(/href="https?:\/\/(\+1\d{10})\/?"/g, 'href="tel:$1"')
  // Every call link whose text or href is a practice number dials that
  // location's tracking number. The live rich text has broken hrefs (28 posts
  // show (334) 218-4500 but dial +13342184517; both spay/neuter pages dial a 760
  // number), so the link TEXT decides first, then the href. Montgomery links are
  // data-tel-external (check:links: site.ts's is the main number); anything
  // else is another organization's.
  .replace(/<a\b([^>]*?)href="tel:([^"]*)"([^>]*)>([\s\S]*?)<\/a>/g, (m, pre, num, post, text) => {
    const loc = PIKE.test(text) ? "pike" : MONT.test(text) ? "mont" : PIKE.test(num) ? "pike" : MONT.test(num) ? "mont" : "";
    return loc === "pike" ? `<a${pre}href="${TEL}"${post}>${text}</a>`
      : loc === "mont" ? `<a${pre}href="${MONT_TEL}"${post} data-tel-external>${text}</a>`
      : `<a${pre}href="tel:${num}"${post} data-tel-external>${text}</a>`;
  })
  // links to the site itself become root-relative (they keep working on any domain)
  .replace(/href="https?:\/\/(?:www\.)?partnersforpetsal\.com(\/[^"]*)?"/g, (m, p) => `href="${p || "/"}"`)
  .replace(/https:\/\/(?:cdn\.prod\.website-files\.com|uploads-ssl\.webflow\.com)\/[0-9a-f]+\/[0-9a-f]+_([^"'\s)]+)/g, (m, f) => `/images/site/${decodeURIComponent(f)}`);
const clear = (dir, ext = ".md") => {
  const d = path.join(root, "src/content", dir);
  fs.mkdirSync(d, { recursive: true });
  for (const f of fs.readdirSync(d)) if (f.endsWith(ext)) fs.unlinkSync(path.join(d, f));
  return d;
};
const write = (dir, slug, front, body = "") => fs.writeFileSync(path.join(dir, `${slug}.md`), `---\n${front.filter(Boolean).join("\n")}\n---\n${body ? `\n${body}\n` : ""}`);

// Doctors ("show-on-home" = the one the homepage shows)
{
  const dir = clear("doctors");
  const items = load("doctors");
  for (const { fieldData: d, createdOn } of items) {
    const main = d["main-image"]?.url && (await download(d["main-image"].url, "doctors", d.slug));
    const second = d["secondary-image"]?.url && d["secondary-image"].url !== d["main-image"]?.url ? await download(d["secondary-image"].url, "doctors", `${d.slug}-2`) : main;
    write(dir, d.slug, [
      `name: ${q(d.name.replace(/\s+/g, " "))}`,
      d["short-name"] && `shortName: ${q(d["short-name"])}`,
      main && `mainImage: ${q(main)}`,
      second && `secondaryImage: ${q(second)}`,
      d["main-image"]?.alt && `imageAltText: ${q(d["main-image"].alt)}`,
      `bioShort: ${q(fixTel(d["bio-short"]))}`,
      `bio: ${q(fixTel(d.bio))}`,
      `showOnHome: ${!!d["show-on-home"]}`,
      `createdOn: ${createdOn}`,
      d.order != null && `order: ${d.order}`,
      d["sufijos-extra"] && `suffix: ${q(d["sufijos-extra"])}`,
      d["card-short-bio"] && `cardShortBio: ${q(fixTel(d["card-short-bio"]))}`,
      d["video-link"] && `videoLink: ${q(d["video-link"])}`,
    ]);
  }
  console.log("doctors", items.length);
}
// Staff Members
{
  const dir = clear("staff");
  for (const { fieldData: s, createdOn } of load("staff")) {
    const img = s.image?.url && (await download(s.image.url, "staff", s.slug));
    write(dir, s.slug, [
      `name: ${q(s.name)}`,
      s.position && `position: ${q(s.position)}`,
      img && `image: ${q(img)}`,
      s.image?.alt && `imageAltText: ${q(s.image.alt)}`,
      `bio: ${q(fixTel(s.bio))}`,
      // Webflow "Pike Road - Chantilly" / "Montgomery -Rob Hill": which location's team page lists them
      `pikeRoad: ${!!s["pike-road"]}`,
      `montgomery: ${!!s.montgomery}`,
      `createdOn: ${createdOn}`,
    ]);
  }
}
// Services Categories + Services (live pages at /services/<slug>) and
// Services Montgomery (live pages at /services-montgomery/<slug>; same shape,
// a few field slugs differ: custom-name-2, page-cover-image, featured-services-heading).
const svcCat = {};
{
  const dir = clear("service-categories");
  for (const c of load("services-categories")) { svcCat[c.id] = c.fieldData.slug; write(dir, c.fieldData.slug, [`name: ${q(c.fieldData.name)}`]); }
}
for (const [coll, folder] of [["services", "services"], ["services-montgomery", "services-montgomery"]]) {
  const dir = clear(folder);
  let n = 0;
  for (const { fieldData: s, createdOn } of load(coll)) {
    const icon = s["service-icon"]?.url && (await download(s["service-icon"].url, folder, `${s.slug}-icon`));
    const cover = s["page-header-image"] || s["page-cover-image"];
    const header = cover?.url && (await download(cover.url, folder, `${s.slug}-header`));
    const blocks = [];
    for (const k of [1, 2, 3, 4]) {
      const body = s[`content-block-${k}`];
      const img = s[`content-image-${k}`]?.url && (await download(s[`content-image-${k}`].url, folder, `${s.slug}-${k}`));
      if (body || img) blocks.push(`  - body: ${q(fixTel(body))}${img ? `\n    image: ${q(img)}` : ""}`);
    }
    const cats = (s["service-category"] || []).map((c) => q(svcCat[c])).filter((c) => c !== '""');
    const custom = s["custom-name"] ?? s["custom-name-2"];
    const fHead = s["featured-service-heading"] ?? s["featured-services-heading"];
    write(dir, s.slug, [
      `name: ${q(s.name)}`,
      custom && `customName: ${q(custom)}`,
      icon && `serviceIcon: ${q(icon)}`,
      header && `pageHeaderImage: ${q(header)}`,
      blocks.length && `contentBlocks:\n${blocks.join("\n")}`,
      cats.length && `serviceCategory: [${cats.join(", ")}]`,
      `featured: ${!!s.featured}`,
      fHead && `featuredHeading: ${q(fHead)}`,
      s["featured-service-text"] && `featuredText: ${q(s["featured-service-text"])}`,
      `showOnSidebarMenu: ${!!s["show-on-sidebar-menu"]}`,
      `createdOn: ${createdOn}`,
      s["meta-title"] && `metaTitle: ${q(s["meta-title"])}`,
      s["meta-description"] && `metaDescription: ${q(s["meta-description"])}`,
    ]);
    n++;
  }
  console.log(folder, n);
}
// Practice Social Links, both locations (icon key = the item slug)
for (const [coll, folder] of [["practice-social-links", "social-links"], ["practice-social-links-montgomery", "social-links-montgomery"]]) {
  const dir = clear(folder, ".json");
  const keys = ["linkedin", "facebook", "x", "instagram", "tiktok", "google"];
  // live lists sort by creation date, newest first (Google, Facebook, Instagram on the Pike Road pages)
  for (const { fieldData: s } of load(coll)) {
    if (!keys.includes(s.slug) || !s.link) { console.log("social skipped:", s.slug); continue; }
    fs.writeFileSync(path.join(dir, `${s.slug}.json`), JSON.stringify({ icon: s.slug, link: s.link }, null, 2) + "\n");
  }
}
// Blog categories
const catSlug = {};
{
  const dir = clear("blog-categories");
  for (const c of load("blog-categories")) { catSlug[c.id] = c.fieldData.slug; write(dir, c.fieldData.slug, [`name: ${q(c.fieldData.name)}`]); }
}
// Blog posts (the live "date" field; posts without one → their creation date)
{
  const dir = clear("blog");
  for (const f of fs.readdirSync(path.join(root, "src/assets/blog"))) if (f.startsWith("example-")) fs.unlinkSync(path.join(root, "src/assets/blog", f));
  let n = 0;
  for (const p of load("blogs")) {
    const f = p.fieldData;
    const slug = f.slug.replace(/-{2,}/g, "-");
    if (slug !== f.slug) console.log("slug normalized (add a redirect):", f.slug);
    const thumb = f["post-thumbnail"]?.url && (await download(f["post-thumbnail"].url, "blog", slug));
    // the live post date: the Date field, else Webflow's Published On (what live shows)
    const date = (f.date || p.lastPublished).slice(0, 10);
    const cats = Array.isArray(f.category) ? f.category : f.category ? [f.category] : [];
    write(dir, slug, [
      `name: ${q(f.name)}`,
      `pubDate: ${date}`,
      !f.date && `hasDate: false`, // no Date field: the /blog list (Date, newest first) puts it last
      f["title-tag"] && `titleTag: ${q(f["title-tag"])}`,
      f["meta-description"] && `metaDescription: ${q(f["meta-description"])}`,
      f["post-summary"] && `postSummary: ${q(f["post-summary"])}`,
      thumb && `postThumbnail: ${q(thumb)}`,
      f["post-thumbnail"]?.alt && `thumbnailAlt: ${q(f["post-thumbnail"].alt)}`,
      cats.length && `category: [${cats.map((c) => q(catSlug[c])).filter((c) => c !== '""').join(", ")}]`,
      f.month && `monthLabel: ${q(f.month)}`,
      `createdOn: ${p.createdOn}`,
      p.lastPublished && `publishedOn: ${p.lastPublished}`,
    ], fixTel(f["post-body"]));
    n++;
  }
  console.log("posts", n);
}
