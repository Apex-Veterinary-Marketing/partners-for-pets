// Site-wide config — NOT a content collection. Webflow models this as two
// CMS collections (Practice Information, Practice Social Links) but both
// are effectively singletons, not repeatable content. See
// Skeleton-Build-Spec.md §4.2. Per-client values get filled in here (or in
// a sibling .json this module imports) during client intake.
//
// NOTE (2026-09-08): direct social-profile links used to live here as a
// plain array (`socialLinks`). They're now their own real content
// collection (src/content/social-links/, accessed via
// getAllSocialLinks()) so each platform's icon renders from the inline-SVG
// library in src/lib/icons/social.ts instead of a name string — see
// content.config.ts. googleReviewsLink/facebookReviewsLink/yelpReviewLink
// below are a different thing (review-platform CTA links used by
// ReputationWidget), unaffected by that move.

export interface SiteInfo {
  practiceName: string;
  // The number SHOWN everywhere. Every tel: link dials callTrackingNumber when
  // set, else this — always build links with phoneHref() from
  // src/lib/utils/phone.ts, never by hand (check:links enforces one number).
  phoneNumber?: string;
  callTrackingNumber?: string; // e.g. "+18635914728" — dialed, never displayed
  email?: string;
  address?: string; // street line — see showStreetAddress
  addressLine2?: string; // "City, ST 00000"
  addressLocality?: string; // city, for the schema PostalAddress
  addressRegion?: string; // state, e.g. "FL"
  postalCode?: string;
  addressLink?: string;
  // Publish the street address? Defaults to true, or to FALSE when mobileVet
  // is true (a mobile/home-based business usually works from a private home).
  // When false, getSiteInfo() drops address, addressLink and mapEmbedLink, so
  // no component, page or schema node can leak it; city/ZIP stay.
  // Confirm with the client at intake — never publish a home address by default.
  showStreetAddress?: boolean;
  mobileVet?: boolean;
  serviceAreaOfCoverage?: string; // comma-separated cities; becomes schema areaServed
  // Primary booking action — every "book" CTA (header button, service pages'
  // closing block, CTA bands) reads these instead of hard-coding a route.
  bookingUrl?: string;
  bookingLabel?: string;
  businessDescription?: string; // one or two plain sentences for the schema Business node
  // Machine-readable hours for schema (hours above is display HTML), e.g.
  // [{ dayOfWeek: ["Monday","Tuesday"], opens: "08:00", closes: "18:00" }]
  openingHoursSpecification?: { dayOfWeek: string[]; opens: string; closes: string }[];
  hours?: string; // rich text/HTML — formatted hours table, not a plain string
  afterHours?: string; // rich text/HTML
  mapEmbedLink?: string;
  googleReviewsLink?: string;
  facebookReviewsLink?: string;
  yelpReviewLink?: string;
  googleRating?: number; // static fallback shown until googleWidgetId is configured
  googleReviewCount?: number;
  logoColor?: string; // asset path
  logoWhite?: string; // asset path
  footerAbout?: string; // ~160-char practice blurb, Footer's About Us column
  cityState?: string; // "[CITY, ST]" display string
  googleWidgetId?: string;
  // UserWay accessibility-widget account id. Optional override only — leave
  // unset to use the agency's own company-wide account (E6izlREqK3, baked
  // into AccessibilityWidget.astro as the default); set this only if a
  // specific client needs their own separate UserWay account.
  userwayAccountId?: string;
  url?: string; // site's canonical origin, e.g. "https://example.com" — the SINGLE
  // place the domain is configured. astro.config.mjs imports this file directly
  // and sets Astro's `site` from this field, so canonical URLs, OG/Twitter tags,
  // and the sitemap all derive from it automatically — never hard-code the
  // domain anywhere else. MUST be the real production domain (no trailing
  // slash) before launch, or canonical/sitemap URLs will point at the
  // placeholder below.
  // Schema.org @type for the site-wide Business node (see Skeleton-Build-Spec.md
  // §9/§14 item 8). Set it from intake — defaults to "VeterinaryCare", but a
  // non-clinic client (trainer, groomer, boarding) is NOT VeterinaryCare:
  // use e.g. ["LocalBusiness", "ProfessionalService"]. A mobile business
  // also sets mobileVet + serviceAreaOfCoverage (→ areaServed).
  businessSchemaType?: string | string[];
}

// Placeholder example data — replace during client intake. Kept non-empty
// so components/pages have something real to render while the skeleton is
// being built and reviewed.
export const siteInfo: SiteInfo = {
  // Values from the live Webflow "Practice Information" CMS record as published
  // on partnersforpetsal.com/practice-information/partners-for-pets (Webflow site
  // 62f1c781e6b906a2d5b39386). Re-check against the CMS record itself (Webflow
  // connector) — email in particular is not published anywhere on the live site.
  practiceName: "Partners for Pets",
  // The Webflow Practice Information values (client, 2026-12-01): every page
  // shows (334) 218-4500 and every tel: link dials the call-tracking number
  // +13344215170 — the Montgomery pages too (one practice number site-wide).
  phoneNumber: "(334) 218-4500",
  // Call-tracking number: every tel: link dials it (phoneHref).
  callTrackingNumber: "+13344215170",
  address: "11123 Chantilly Parkway Unit G,", // trailing comma as in the Webflow record (schema strips it)
  addressLine2: "Pike Road, AL 36064",
  addressLocality: "Pike Road",
  addressRegion: "AL",
  postalCode: "36064",
  mobileVet: false,
  showStreetAddress: true,
  // The live "Contact Us For Availability!" CTA goes to Covetrus online scheduling.
  bookingUrl: "https://olsr1.covetrus.com/#?AID=0fWHtg209LCx38ERG3TS9PRVG&cl=1&location=0",
  bookingLabel: "Request An Appointment",
  cityState: "Pike Road, AL",
  businessSchemaType: "VeterinaryCare",
  businessDescription:
    "Partners for Pets proudly serves Pike Road, AL with veterinary care, plus locations in Montgomery and Prattville.",
  hours: "<p>Monday - Friday 7 am-5:30 pm</p><p>Sunday 1:00pm -5:00pm (Chantilly office only)</p>",
  openingHoursSpecification: [
    { dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "07:00", closes: "17:30" },
    { dayOfWeek: ["Sunday"], opens: "13:00", closes: "17:00" },
  ],
  mapEmbedLink:
    "https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d13481.695107328425!2d-86.1253585!3d32.3541755!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x0%3A0x7f278745384246ba!2sPartners%20for%20Pets%20Veterinary%20Hospital!5e0!3m2!1sen!2sar!4v1660147323449!5m2!1sen!2sar",
  googleReviewsLink:
    "https://www.google.com/search?q=partners+for+pets+reviews",
  facebookReviewsLink: "https://www.facebook.com/PartnersforPetsLLC/reviews/?ref=page_internal",
  yelpReviewLink:
    "https://www.yelp.com/writeareview/biz/tMHGdhQo128Fl5Rx4fTPhg?return_url=%2Fbiz%2FtMHGdhQo128Fl5Rx4fTPhg&review_origin=biz-details-war-button",
  // Floating Google reviews badge (live footer embed).
  googleWidgetId: "ChIJbeLRFrAtjIgRukZCOEWHJ38",
  url: "https://www.partnersforpetsal.com", // final canonical host at launch (developer, 2026-12-02); apex 301s to www
  logoColor: "/images/site/Logo_Partners_for_pets.png",
  logoWhite: "/images/site/Logo_Partners_for_pets.png",
};
