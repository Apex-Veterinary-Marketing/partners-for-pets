// Astro's HTML compression drops whitespace runs that contain a line break
// when they touch a tag ("or\n      <a href…>text us</a>\n      to request"
// renders as "or<a…>text us</a>to request"), which removes real spaces the live
// Webflow page shows. This rewrites every such run in a ported page's markup to
// a single space, so the browser renders it exactly like the live page.
// Runs that are exactly ">\n<" are left alone: the porter inserts those for
// readability only (they did not exist on the live page, and Astro drops them).
// Frontmatter, <script>/<style> blocks and {…} expression lines are untouched.
//
//   node scripts/webflow-replica/fix-ws.mjs <file.astro> [...]
import fs from "node:fs";

export function fixWhitespace(markup) {
  return markup.replace(/(<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>)|(\S?)([ \t]*\n\s*)(?=(\S))/g, (m, block, before, ws, after) => {
    if (block) return block;
    if (ws === "\n" && before === ">" && after === "<") return m; // porter's own line break
    // keep JSX/expression structure readable and valid
    if (/[{}()]/.test(before) || /[{}()]/.test(after)) return m;
    if (before === ">" && after === "<" && !/[ \t]/.test(ws)) return m;
    return before + " ";
  });
}

if (process.argv[1]?.endsWith("fix-ws.mjs")) {
  for (const file of process.argv.slice(2)) {
    const src = fs.readFileSync(file, "utf8");
    const m = src.match(/^---\n[\s\S]*?\n---\n/);
    const head = (m ? m[0] : "") + (src.slice(m ? m[0].length : 0).match(/^[ \t\r\n]*/)?.[0] ?? "");
    const out = head + fixWhitespace(src.slice(head.length));
    if (out !== src) { fs.writeFileSync(file, out); console.log("fixed", file); }
  }
}
