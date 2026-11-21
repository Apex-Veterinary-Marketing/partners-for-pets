// Replace one ported element (and everything inside it) in a generated page with
// Astro code — used to hand-finish CMS lists after gen-page.mjs.
//
//   node scripts/webflow-replica/splice.mjs <page.astro> '<opening tag prefix>' <replacement-file|-> [--import='import X from "…";'] [--front='const …;']
//
// The element is the first one whose opening tag starts with the prefix; its end
// is found by balancing tags of the same name. --import / --front lines are added
// to the frontmatter (once).
import fs from "node:fs";

const [, , file, prefix, replFile] = process.argv;
const opts = process.argv.slice(5);
const repl = replFile === "-" ? fs.readFileSync(0, "utf8") : fs.readFileSync(replFile, "utf8");
let src = fs.readFileSync(file, "utf8");
const start = src.indexOf(prefix);
if (start < 0) throw new Error(`not found: ${prefix}`);
const tag = prefix.match(/^<(\w+)/)[1];
const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
re.lastIndex = start;
let depth = 0, end = -1, m;
while ((m = re.exec(src))) {
  if (m[0].startsWith("</")) { if (--depth === 0) { end = m.index + m[0].length; break; } }
  else depth++;
}
if (end < 0) throw new Error("unbalanced");
src = src.slice(0, start) + repl.trim() + src.slice(end);
for (const o of opts) {
  const line = o.replace(/^--(import|front)=/, "");
  if (src.includes(line)) continue;
  const fm = src.indexOf("\n---", 4);
  if (o.startsWith("--import=")) {
    const lastImport = src.lastIndexOf("\nimport ", fm);
    const at = lastImport >= 0 ? src.indexOf("\n", lastImport + 1) : src.indexOf("\n", 3);
    src = src.slice(0, at) + "\n" + line + src.slice(at);
  } else src = src.slice(0, fm) + "\n" + line + src.slice(fm);
}
fs.writeFileSync(file, src);
console.log("spliced", file, `${end - start} chars`);
