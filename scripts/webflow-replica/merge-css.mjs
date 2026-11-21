// Merge two Webflow per-page CSS files (already converted + prettified) into one,
// preserving Webflow's global rule order. Both inputs are ordered subsequences of
// the site's full stylesheet, so an LCS alignment gives a consistent supersequence.
// usage: node merge-css.mjs a.css b.css out.css
import fs from "node:fs";
const [, , aFile, bFile, outFile] = process.argv;

function flatten(css) {
  const out = [];
  let i = 0;
  const n = css.length;
  const readBlock = (start) => {
    // returns index after matching }
    let depth = 0;
    for (let j = start; j < n; j++) {
      if (css[j] === "{") depth++;
      else if (css[j] === "}") { depth--; if (depth === 0) return j + 1; }
    }
    throw new Error("unbalanced");
  };
  while (i < n) {
    while (i < n && /\s/.test(css[i])) i++;
    if (i >= n) break;
    if (css.startsWith("/*", i)) { const e = css.indexOf("*/", i) + 2; i = e; continue; }
    const brace = css.indexOf("{", i);
    const head = css.slice(i, brace).trim();
    const end = readBlock(brace);
    if (head.startsWith("@media")) {
      const inner = css.slice(brace + 1, end - 1);
      for (const r of flatten(inner)) out.push({ media: head, rule: r.rule });
    } else {
      out.push({ media: "", rule: css.slice(i, end).trim().replace(/\n\s+/g, "\n  ").replace(/\n\s*}$/, "\n}") });
    }
    i = end;
  }
  return out;
}

const A = flatten(fs.readFileSync(aFile, "utf8"));
const B = flatten(fs.readFileSync(bFile, "utf8"));
const key = (x) => x.media + "||" + x.rule.replace(/\s+/g, " ");
const ak = A.map(key), bk = B.map(key);
const n = A.length, m = B.length;
const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
  dp[i][j] = ak[i] === bk[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
const merged = [];
let i = 0, j = 0, added = 0;
while (i < n || j < m) {
  if (i < n && j < m && ak[i] === bk[j]) { merged.push(A[i]); i++; j++; }
  else if (j < m && (i >= n || dp[i][j + 1] >= dp[i + 1][j])) {
    // skip B rules already present elsewhere in A (identical text)
    if (!ak.includes(bk[j])) { merged.push(B[j]); added++; }
    j++;
  } else { merged.push(A[i]); i++; }
}
// regroup consecutive same-media rules
let css = "", cur = null;
for (const r of merged) {
  if (r.media !== cur) {
    if (cur) css += "}\n";
    cur = r.media;
    if (cur) css += cur + " {\n";
  }
  css += (cur ? r.rule.replace(/^/gm, "  ") : r.rule) + "\n";
}
if (cur) css += "}\n";
fs.writeFileSync(outFile, css);
console.log(`A=${n} B=${m} added=${added} total=${merged.length}`);
