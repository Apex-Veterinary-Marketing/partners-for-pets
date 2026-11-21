import fs from "node:fs";

const { parse, renderSync, ELEMENT_NODE } = await import(new URL("../../node_modules/ultrahtml/dist/index.js", import.meta.url).href);
const html = fs.readFileSync(process.argv[2], "utf8");
const doc = parse(html);
// remove invisible / scripts
function prune(node){ if(!node.children) return; node.children = node.children.filter(c=>{
  if(c.type===ELEMENT_NODE){ const cls=c.attributes?.class||""; if(/\bw-condition-invisible\b/.test(cls)) return false; if(["script","style","noscript"].includes(c.name)) return false;
   for(const k of Object.keys(c.attributes||{})) if(/^(data-w-id|srcset|sizes|loading)$/.test(k)) delete c.attributes[k];
  }
  prune(c); return true;});}
prune(doc);
const out = renderSync(doc);
fs.writeFileSync(process.argv[3], out);
