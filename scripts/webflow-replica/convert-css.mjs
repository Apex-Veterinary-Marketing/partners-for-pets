// Convert Webflow page CSS into token-contract CSS for the Astro repo.
import fs from "node:fs";
const [, , inFile, outFile, tokOut] = process.argv;
let css = fs.readFileSync(inFile, "utf8");
const named = { red: "#ff0000", white: "#ffffff", black: "#000000" };
const norm = (h) => { let x = h.slice(1).toLowerCase(); if (x.length === 3 || x.length === 4) x = [...x].map((c) => c + c).join(""); return "#" + x; };
// Tier 1 = the site's own Webflow "Base" collection, read from the :root block
// of the live stylesheet (first name wins when two share a value); the block
// itself is dropped (it lives in tokens.css).
const tier1 = {};
for (const [, name, raw] of (css.match(/:root\s*\{([^}]*)\}/)?.[1] ?? "").matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) {
  const v = raw.trim().toLowerCase();
  const hex = v.startsWith("#") ? norm(v) : named[v];
  if (hex && !tier1[hex]) tier1[hex] = name;
}
css = css.replace(/:root\s*\{[^}]*\}/, "");
const extra = new Map();
const tokenFor = (hex) => {
  const n = norm(hex);
  if (n === "#00000000") return "transparent";
  if (tier1[n] && n !== "#000000") return `var(${tier1[n]})`;
  const name = `--wf-${n.slice(1)}`;
  extra.set(name, n);
  return `var(${name})`;
};
// replace hex literals (not inside url())
css = css.replace(/url\([^)]*\)|#[0-9a-fA-F]{3,8}\b/g, (m) => (m.startsWith("url(") ? m : tokenFor(m)));
// named colors in color-ish declarations
css = css.replace(/((?:color|background(?:-color)?|border(?:-[a-z]+)*|outline(?:-color)?|fill|stroke|box-shadow|text-shadow)\s*:[^;{}]*)/g, (decl) =>
  decl.replace(/(?<![-\w])(red|white|black)\b/g, (w) => tokenFor(named[w])));
// transitions
const dur = { ".45s": "var(--motion-duration-450)", "0.45s": "var(--motion-duration-450)", ".5s": "var(--motion-duration-500)", "0.5s": "var(--motion-duration-500)", ".8s": "var(--motion-duration-800)", ".15s": "var(--motion-duration-fast)", "0.2s": "var(--motion-duration-base)", ".2s": "var(--motion-duration-base)", "0.3s": "var(--motion-duration-slow)", ".3s": "var(--motion-duration-slow)", "0.15s": "var(--motion-duration-fast)" };
css = css.replace(/((?:transition|animation)[a-z-]*\s*:[^;{}]*)/g, (decl) =>
  decl.replace(/(?<![\w.])\d*\.?\d+m?s\b/g, (d) => dur[d] ?? d).replace(/\bease-in\b(?!-)/g, "var(--motion-ease-in)"));
// Webflow's named easing curves → motion tokens (tokens.css)
const ease = { "0.19,1,0.22,1": "--motion-ease-out-expo", "0.39,0.575,0.565,1": "--motion-ease-out-sine", "0.86,0,0.07,1": "--motion-ease-in-out-quint", "0.755,0.05,0.855,0.06": "--motion-ease-in-quint", "0.55,0.055,0.675,0.19": "--motion-ease-in-cubic", "0.6,0.04,0.98,0.335": "--motion-ease-in-circ", "0.645,0.045,0.355,1": "--motion-ease-in-out-cubic" };
css = css.replace(/cubic-bezier\(([^)]*)\)/g, (m, args) => {
  const t = ease[args.replace(/\s+/g, "").split(",").map((n) => (n.startsWith(".") ? "0" + n : n)).join(",")];
  if (!t) throw new Error("unmapped easing " + m);
  return `var(${t})`;
});
// w-node ids -> classes
css = css.replace(/#office-hours\.w-node-/g, ".w-node-").replace(/#w-node-/g, ".w-node-");
// local asset paths
css = css.replace(/url\("https:\/\/cdn\.prod\.website-files\.com\/[^/]+\/[0-9a-f]+_([^"]+)"\)/g, (_, f) => `url("/images/site/${decodeURIComponent(f)}")`);
css = css.replace(/url\((?:"|')?https:\/\/cdn\.prod\.website-files\.com\/[^/]+\/[0-9a-f]+_((?:\\.|[^)"'\\])+)(?:"|')?\)/g, (_, f) => `url("/images/site/${decodeURIComponent(f.replace(/\\(.)/g, "$1"))}")`); // names may hold CSS-escaped parens: 8754%20\(1\).jpg
fs.writeFileSync(outFile, css);
fs.writeFileSync(tokOut, [...extra].sort().map(([k, v]) => `  ${k}: ${v};`).join("\n") + "\n");
console.log("extra tokens", extra.size);
