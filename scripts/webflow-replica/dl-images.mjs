// Download every /images/site/<file> a ported page needs from the live Webflow CDN.
//
//   node scripts/webflow-replica/dl-images.mjs <live.html|live.css> [...]  (sources to find CDN URLs in)
//
// Scans src/ for /images/site/<file> references, finds each file's CDN URL in
// the given live sources (+ image-map.json from earlier runs), and downloads the
// missing ones into public/images/site/. image-map.json records the mapping.
import fs from "node:fs";
import path from "node:path";

// strip a trailing ")" that closes a CSS url(...) rather than belonging to the name
const bal = (s) => { while (s.endsWith(")") && (s.match(/\(/g) || []).length < (s.match(/\)/g) || []).length) s = s.slice(0, -1); return s; };
const mapFile = new URL("./image-map.json", import.meta.url);
const map = fs.existsSync(mapFile) ? JSON.parse(fs.readFileSync(mapFile, "utf8")) : {};
for (const src of process.argv.slice(2)) {
  // background-video URLs encode the folder slash as %2F
  const text = fs.readFileSync(src, "utf8").replace(/&amp;/g, "&").replace(/(website-files\.com\/[0-9a-f]+)%2F/g, "$1/");
  for (let [url] of text.matchAll(/https:\/\/(?:cdn\.prod\.website-files\.com|uploads-ssl\.webflow\.com)\/[0-9a-f]+\/[0-9a-f]+_(?:\\[()]|[^"'\s&,\\;{}])+/g)) {
    url = bal(url.replace(/\\([()])/g, "$1").replace(/\\+$/, "")); // CSS-escaped parens; JSON dumps escape the closing quote
    let name;
    // truncated/odd match → skip; CMS image names are often double-encoded (%2520)
    try { name = url.replace(/^.*\/[0-9a-f]+_/, ""); for (let i = 0; i < 3 && /%[0-9A-Fa-f]{2}/.test(name); i++) name = decodeURIComponent(name); } catch { continue; }
    map[name] ??= url;
  }
}
const used = new Set();
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/\.(astro|css|ts|md|json|mjs)$/.test(e.name)) for (const [, f] of fs.readFileSync(p, "utf8").matchAll(/\/images\/site\/([^"'&`,]+)/g)) used.add(bal(f.trim()));
  }
})("src");
fs.mkdirSync("public/images/site", { recursive: true });
let missing = 0;
for (const f of [...used].sort()) {
  const out = path.join("public/images/site", f);
  if (fs.existsSync(out)) continue;
  const url = map[f];
  if (!url) { console.log("NO URL", f); missing++; continue; }
  const r = await fetch(url);
  if (!r.ok) { console.log("HTTP", r.status, f); missing++; continue; }
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  console.log("got", f);
}
fs.writeFileSync(mapFile, JSON.stringify(Object.fromEntries(Object.entries(map).sort()), null, 1) + "\n");
if (missing) process.exitCode = 1;
