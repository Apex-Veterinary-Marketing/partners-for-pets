// Extract the live IX2 data (the object literal passed to Webflow.require("ix2").init(...))
// from a downloaded Webflow site bundle, statically with @babel/parser (no eval).
//   node scripts/webflow-replica/extract-ix2.mjs client-docs/live/js/<bundle>.js client-docs/live/ix2.json
import fs from "node:fs";
import { parse } from "@babel/parser";

const [, , inFile, outFile] = process.argv;
const src = fs.readFileSync(inFile, "utf8");
const ast = parse(src, { sourceType: "script", errorRecovery: true });

function value(n) {
  switch (n.type) {
    case "ObjectExpression": {
      const o = {};
      for (const p of n.properties) {
        if (p.type !== "ObjectProperty") throw new Error("unsupported property " + p.type);
        const k = p.key.type === "Identifier" ? p.key.name : p.key.value;
        o[k] = value(p.value);
      }
      return o;
    }
    case "ArrayExpression": return n.elements.map(value);
    case "StringLiteral": case "NumericLiteral": case "BooleanLiteral": return n.value;
    case "NullLiteral": return null;
    case "UnaryExpression":
      if (n.operator === "-") return -value(n.argument);
      if (n.operator === "!") return !value(n.argument);
      break;
    case "TemplateLiteral": if (!n.expressions.length) return n.quasis[0].value.cooked; break;
    case "Identifier": if (n.name === "undefined") return undefined; break;
  }
  throw new Error("unsupported node " + n.type + " at " + n.start);
}

let found;
(function walk(n) {
  if (found || !n || typeof n.type !== "string") return;
  if (n.type === "CallExpression" && n.callee.type === "MemberExpression" && n.callee.property.name === "init") {
    const obj = n.callee.object;
    if (obj.type === "CallExpression" && obj.arguments[0]?.value === "ix2") { found = value(n.arguments[0]); return; }
  }
  for (const k of Object.keys(n)) {
    const c = n[k];
    if (Array.isArray(c)) c.forEach(walk);
    else if (c && typeof c.type === "string") walk(c);
  }
})(ast.program);
if (!found) throw new Error("ix2 init not found");
fs.writeFileSync(outFile, JSON.stringify(found, null, 1));
console.log("events", Object.keys(found.events).length, "actionLists", Object.keys(found.actionLists).length);
