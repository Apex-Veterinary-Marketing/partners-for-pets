import { defineCollection, reference, z } from "astro:content";
import { glob } from "astro/loaders";

const doctors = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx,json}", base: "./src/content/doctors" }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      shortName: z.string().optional(),
      bioShort: z.string().optional(), // rich text (HTML/MD) — Webflow: RichText
      bio: z.string().optional(), // rich text (HTML/MD) — Webflow: RichText
      mainImage: image().optional(),
      secondaryImage: image().optional(),
      showOnHome: z.boolean().default(false),
      imageAltText: z.string().optional(),
      order: z.number().optional(), // Webflow "Order" (sort key on the live site)
      suffix: z.string().optional(), // Webflow "Sufijos Extra" (e.g. "DVM, Founder")
      cardShortBio: z.string().optional(), // Webflow "Card Short Bio" (rich text)
      videoLink: z.string().optional(), // Webflow "Video Link"
      createdOn: z.coerce.date().optional(), // Webflow item creation time (live collection-list sort key)
    }),
});

const staff = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx,json}", base: "./src/content/staff" }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      position: z.string().optional(),
      image: image().optional(),
      bio: z.string().optional(), // rich text
      imageAltText: z.string().optional(),
      secondPosition: z.string().optional(), // Webflow "Second Position" (e.g. a credential)
      order: z.number().optional(), // Webflow "Order" (sort key on the live site)
      cardBio: z.string().optional(), // Webflow "Card Bio" (rich text)
      pikeRoad: z.boolean().default(false), // Webflow "Pike Road - Chantilly": on the Pike Road team page
      montgomery: z.boolean().default(false), // Webflow "Montgomery -Rob Hill": on the Montgomery team page
      createdOn: z.coerce.date().optional(), // Webflow item creation time (live collection-list sort key)
    }),
  // NOTE: Staff's real Webflow schema is a strict subset of Doctors' — no
  // bioShort, no secondaryImage, no showOnHome. Don't assume the two are
  // identical; they aren't, in the live source (see Skeleton-Build-Spec.md §4).
});

const serviceCategories = defineCollection({
  loader: glob({ pattern: "**/*.{md,json}", base: "./src/content/service-categories" }),
  schema: z.object({
    name: z.string(), // plain text only — categories are just names
  }),
});

const blogCategories = defineCollection({
  loader: glob({ pattern: "**/*.{md,json}", base: "./src/content/blog-categories" }),
  schema: z.object({
    name: z.string(), // plain text only
  }),
});

// Shared by Services (Pike Road, /services/<slug>) and Services Montgomery
// (/services-montgomery/<slug>) — the live site keeps two parallel Webflow
// collections with the same shape, one per location.
const serviceSchema = ({ image }: { image: () => any }) =>
    z.object({
      name: z.string(),
      customName: z.string().optional(),
      serviceIcon: image().optional(),
      pageHeaderImage: image().optional(),
      contentBlocks: z
        .array(
          z.object({
            body: z.string(),
            image: image().optional(),
            // "cta": the closing booking block (body + the site's booking
            // button, no image). Standard service page (agency Webflow
            // structure): 3 text+image blocks, then one "cta" block, then FAQs.
            style: z.enum(["default", "cta"]).default("default"),
          })
        )
        .default([]),
      serviceCategory: z.array(reference("serviceCategories")).default([]),
      featured: z.boolean().default(false),
      featuredHeading: z.string().optional(),
      featuredText: z.string().optional(),
      order: z.number().optional(), // Webflow "Order" (homepage Featured Services sort key)
      video: z.string().optional(), // Webflow "Video"
      showOnSidebarMenu: z.boolean().default(true),
      metaTitle: z.string().optional(),
      metaDescription: z.string().optional(),
      faqs: z
        .array(
          z.object({
            question: z.string(),
            answer: z.string(),
          })
        )
        .default([]),
      manualSchema: z.string().optional(),
      createdOn: z.coerce.date().optional(), // Webflow item creation time (live lists: sidebar oldest first, menus newest first)
    });
const services = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx,json}", base: "./src/content/services" }),
  schema: serviceSchema,
});
const servicesMontgomery = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx,json}", base: "./src/content/services-montgomery" }),
  schema: serviceSchema,
});

// BLOG POST CONTRACT — docs/BLOG-POST-CONTRACT.md. Posts are also published by
// external automations (Zapier / Make / n8n → GitHub), so the storage is fixed
// in every fork even when the public URL changes (/blog, /resources, …):
//   posts   src/content/blog/<slug>.md      images  src/assets/blog/<file>
// Only ADD optional fields here; never rename/remove one or make one required
// (it would break every automation already publishing to the fork).
// `npm run check:posts` validates posts against this contract.
const blog = defineCollection({
  loader: glob({ pattern: "*.{md,mdx}", base: "./src/content/blog" }),
  schema: ({ image }) =>
    z.object({
      name: z.string(), // post title (H1)
      pubDate: z.coerce.date(), // YYYY-MM-DD; a future date = scheduled (hidden until a build on/after it)
      draft: z.boolean().default(false), // true = never published, whatever the date
      titleTag: z.string().optional(), // SEO title (≤ 60 chars)
      metaDescription: z.string().optional(), // ≤ 160 chars
      postSummary: z.string().optional(), // card excerpt
      postThumbnail: image().optional(), // "../../assets/blog/<file>"
      thumbnailAlt: z.string().optional(),
      author: reference("doctors").optional(), // a doctors/ entry id, when a doctor wrote it
      authorName: z.string().optional(), // byline when there's no doctor author
      category: z.array(reference("blogCategories")).default([]),
      readTime: z.string().optional(), // e.g. "5 min read"
      keyTakeaways: z.array(z.string()).default([]),
      sources: z.array(z.object({ text: z.string(), url: z.string().url() })).default([]),
      featured: z.boolean().default(false),
      monthLabel: z.string().optional(), // legacy display override for the date
      createdOn: z.coerce.date().optional(), // Webflow item creation time (live tie-break sort)
      hasDate: z.boolean().default(true), // false = the Webflow Date field is empty (pubDate is then its Published On); such posts sort last in the live /blog list
      publishedOn: z.coerce.date().optional(), // Webflow "Published On" — the date the live post page shows (Arizona time)
    }),
});

const testimonials = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx,json}", base: "./src/content/testimonials" }),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      testimonial: z.string(),
      image: image().optional(), // usage optional — slider/card render fine without one
      imageAltText: z.string().optional(),
    }),
});

// Direct links to the practice's own social/review profile pages — distinct
// from site.ts's googleReviewsLink/facebookReviewsLink/yelpReviewLink
// (review-platform CTAs used by ReputationWidget). "icon" names a key into
// src/lib/icons/social.ts's inline-SVG library rather than an image asset,
// so the icon can inherit color via currentColor (header/footer render it
// differently depending on scroll/theme state). See Skeleton-Build-Spec.md §6.
export const SOCIAL_ICON_KEYS = ["linkedin", "facebook", "x", "instagram", "tiktok", "google"] as const;
export type SocialIconKey = (typeof SOCIAL_ICON_KEYS)[number];

const socialLinks = defineCollection({
  loader: glob({ pattern: "**/*.{md,json}", base: "./src/content/social-links" }),
  schema: z.object({
    icon: z.enum(SOCIAL_ICON_KEYS),
    link: z.string(),
  }),
});
// The Montgomery location's own social links (Webflow "Practice Social Links-Montgomeries").
const socialLinksMontgomery = defineCollection({
  loader: glob({ pattern: "**/*.{md,json}", base: "./src/content/social-links-montgomery" }),
  schema: z.object({
    icon: z.enum(SOCIAL_ICON_KEYS),
    link: z.string(),
  }),
});

export const collections = { doctors, staff, serviceCategories, blogCategories, services, servicesMontgomery, blog, socialLinks, socialLinksMontgomery, testimonials };
