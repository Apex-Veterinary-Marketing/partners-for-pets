// Live IX2 interactions (Carson Animal Hospital), shared by gen-page.mjs and gen-chrome.mjs.
//
// ix-map.json is derived from the live Webflow interactions data (parsed
// statically from the site's Webflow bundle into client-docs/live/ix2.json):
//   node scripts/webflow-replica/ix.mjs client-docs/live/ix2.json   → rewrites ix-map.json
//
// markIx(html) pre-marks the targets in a downloaded live page with the
// attributes WebflowInteractions.astro / styles/site.css implement:
//   data-ix="up|left|right|fade|fade-out|shrink"  "scroll into view" presets
//     (1000ms outQuart; data-ix-delay ms; data-ix-offset = IX2 offset in % of
//     the viewport; data-ix-min = only from this width up, from IX2 breakpoints)
//   data-ix-lift    "Button Animation*": the button lifts 6px on hover
//   data-ix-line    "Line Animation Hover": the heading's .color-line widens 20% → 50%
//   data-ix-sline   "Line Animation Services Hover*": .color-line-services widens 20% → 40%
// and drops IX2's initial inline styles (opacity:0 / transforms) on them.
import fs from "node:fs";

const mapFile = new URL("./ix-map.json", import.meta.url);
const PRESET = { slideInBottom: "up", slideInLeft: "left", slideInRight: "right", slideInTop: "down", fadeIn: "fade", fadeOut: "fade-out", shrinkIn: "shrink", growIn: "grow" };
const MIN = { main: 992, medium: 768, small: 480, tiny: 0 };

function build(ix2) {
  const out = { byId: {}, bySel: {} };
  const add = (t, attrs) => {
    if (t.selector) Object.assign((out.bySel[t.selector] ??= {}), attrs);
    else if (t.id) Object.assign((out.byId[t.id.split("|").pop()] ??= {}), attrs); // component events have no page prefix
  };
  for (const e of Object.values(ix2.events)) {
    const t = e.target || {};
    if (t.appliesTo === "PAGE") continue;
    const al = e.action.config.actionListId;
    if ((e.eventTypeId === "SCROLL_INTO_VIEW" || e.eventTypeId === "SCROLL_OUT_OF_VIEW") && PRESET[al]) {
      const c = Array.isArray(e.config) ? e.config[0] : e.config;
      const a = { "data-ix": PRESET[al] };
      // "scroll out of view": hidden until the element has left the viewport once
      if (e.eventTypeId === "SCROLL_OUT_OF_VIEW") a["data-ix-trigger"] = "out";
      if (c.delay) a["data-ix-delay"] = String(c.delay);
      if (c.scrollOffsetValue) a["data-ix-offset"] = String(c.scrollOffsetValue);
      const mins = e.mediaQueries.map((m) => MIN[m]);
      if (Math.min(...mins) > 0) a["data-ix-min"] = String(Math.min(...mins));
      add(t, a);
    } else if (e.eventTypeId === "MOUSE_OVER") {
      const title = ix2.actionLists[al]?.title || "";
      if (/^Button Animation/.test(title)) add(t, { "data-ix-lift": "" });
      else if (/^Line Animation Hover/.test(title)) add(t, { "data-ix-line": "" });
      else if (/^Line Animation Services Hover/.test(title)) add(t, { "data-ix-sline": "" });
    }
  }
  return out;
}

const map = () => JSON.parse(fs.readFileSync(mapFile, "utf8"));

export function markIx(html) {
  const { byId, bySel } = map();
  const attrStr = (a) => Object.entries(a).map(([k, v]) => (v === "" ? k : `${k}="${v}"`)).join(" ");
  const strip = (tag) => tag.replace(/ style="(?:opacity:0;?|-webkit-transform:[^"]*|opacity:0;-webkit-transform:[^"]*|-webkit-transform:[^"]*opacity:0;?)"/, "");
  html = html.replace(/<([a-z0-9]+) [^>]*data-w-id="([^"]+)"[^>]*>/g, (m, tag, id) => (byId[id] ? strip(m.replace(/^<(\w+)/, `<$1 ${attrStr(byId[id])}`)) : m));
  for (const [sel, a] of Object.entries(bySel)) {
    const classes = sel.split(".").filter(Boolean);
    html = html.replace(/<([a-z0-9]+) [^>]*class="([^"]*)"[^>]*>/g, (m, tag, cls) => {
      const list = cls.split(/\s+/);
      if (!classes.every((c) => list.includes(c)) || m.includes(" data-ix")) return m;
      return strip(m.replace(/^<(\w+)/, `<$1 ${attrStr(a)}`));
    });
  }
  return html;
}

if (process.argv[1]?.endsWith("ix.mjs") && process.argv[2]) {
  const m = build(JSON.parse(fs.readFileSync(process.argv[2], "utf8")));
  fs.writeFileSync(mapFile, JSON.stringify(m, null, 1) + "\n");
  console.log("ids", Object.keys(m.byId).length, "selectors", Object.keys(m.bySel).length, m.bySel);
}
