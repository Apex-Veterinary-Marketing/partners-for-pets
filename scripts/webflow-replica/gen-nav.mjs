// Print a page's own Webflow navbar(s) as an Astro <Fragment slot="header">
// for pages whose nav differs from the shared Header (live HomeVet and How'd
// We Do pages). Same transforms as Header.astro: hooks for NavRuntime.astro,
// tel/booking from site.ts, the w-nav overlay.
//
//   node scripts/webflow-replica/gen-nav.mjs <live.html> <scroll|inverted|static>
import path from "node:path";
import { execFileSync } from "node:child_process";
const [, , src, slide = "scroll"] = process.argv;
const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1"));
let n = execFileSync(process.execPath, [path.join(here, "port.mjs"), src, "navbar", "--outer-all"], { encoding: "utf8" });
n = n
  .replace(/<!-- Google Tag Manager \(noscript\) -->\n<!-- End Google Tag Manager \(noscript\) -->/g, "")
  .replace(/ data-animation="default" data-duration="400" data-easing="ease" data-easing2="ease" role="banner" class="navbar w-nav">/g, ` role="banner" class="navbar w-nav" data-header data-slide="${slide}">`)
  .replace(/href="https:\/\/www\.pethealthnetworkpro\.com[^"]*"/g, "href={site.bookingUrl}")
  .replace(/<nav role="navigation" class="nav-menu w-nav-menu">/g, '<nav role="navigation" class="nav-menu w-nav-menu" data-nav-menu>')
  .replace(/<div class="menu-button w-nav-button">/g, '<div class="menu-button w-nav-button" role="button" tabindex="0" aria-label="menu" aria-expanded="false" data-nav-button>')
  .replace(/<div class="([^"]*)w-dropdown-toggle">/g, '<div class="$1w-dropdown-toggle" role="button" tabindex="0" aria-haspopup="menu" aria-expanded="false">')
  .replace(/w-icon-dropdown-toggle"><\/div>/g, 'w-icon-dropdown-toggle" aria-hidden="true"></div>')
  .replace(/ data-(?:hover|delay)="[^"]*"/g, "")
  .replace(/<div class="navbar-slidein">/g, `<div class="navbar-slidein"${slide === "static" ? "" : ' style="display:none;opacity:0"'}>`)
  .replace(/<div style="display:none;opacity:0" class="navbar-slidein">/g, `<div class="navbar-slidein"${slide === "static" ? "" : ' style="display:none;opacity:0"'}>`);
// close each navbar with its w-nav overlay (webflow.js appends one per nav)
const parts = n.split(/(?=<div data-collapse="medium")/).filter(Boolean).map((p) => p.replace(/<\/div>\s*$/, '<div class="w-nav-overlay" data-nav-overlay></div></div>'));
process.stdout.write(`<Fragment slot="header">\n${parts.join("\n").replace(/><(?=div|nav|a )/g, ">\n<")}\n</Fragment>\n`);
