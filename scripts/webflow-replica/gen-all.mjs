// Port every published static page of partnersforpetsal.com (Partners for Pets
// replica) from the downloads in client-docs/live/pages/ (one file per page,
// "/" → "_" in the path). CMS template pages (services, services-montgomery,
// services-categories, doctors, staff, blog, blog-categories) and the blog lists
// are hand-written from ported samples — not generated here.
//
//   node scripts/webflow-replica/gen-all.mjs
import { execFileSync } from "node:child_process";
import path from "node:path";

const here = path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1"));
// live path → src/pages route file
const PAGES = {
  index: "index",
  "cherry-payment-options": "cherry-payment-options",
  "new-client-form": "new-client-form",
  "online-forms": "online-forms",
  "general-information-request": "general-information-request",
  services: "services/index",
  "meet-the-team": "meet-the-team",
  faq: "faq",
  "photo-gallery": "photo-gallery",
  "montgomery/cherry-payment-options": "montgomery/cherry-payment-options",
  "montgomery/general-information-request-montgomery": "montgomery/general-information-request-montgomery",
  "montgomery/photo-gallery-montgomery": "montgomery/photo-gallery-montgomery",
  "montgomery/faq-montgomery": "montgomery/faq-montgomery",
  "montgomery/new-client-form-montgomery": "montgomery/new-client-form-montgomery",
  // montgomery/contact-us-montgomery: not ported — deleted at the client's request
  // (2026-12-01; nothing linked to it). public/_redirects 301s it to /general-information-request.
  "montgomery/services-montgomery": "montgomery/services-montgomery",
  "montgomery/meet-our-team-in-montgomery": "montgomery/meet-our-team-in-montgomery",
  "montgomery/home-vet-near-me": "montgomery/home-vet-near-me",
  "montgomery/appointment-request": "montgomery/appointment-request",
};
const only = process.argv.slice(2);
for (const [live, route] of Object.entries(PAGES)) {
  if (only.length && !only.includes(live)) continue;
  const src = `client-docs/live/pages/${live.replace(/\//g, "_")}.html`;
  execFileSync(process.execPath, [path.join(here, "gen-page.mjs"), src, `src/pages/${route}.astro`], { stdio: "inherit" });
}
