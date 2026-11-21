// Webflow's default date format on this site ("November 12, 2026"), in UTC
// like the CMS stores it.
export const webflowDate = (d?: Date) =>
  d ? d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }) : "";

// Live /blog list order: Webflow "Date" newest first, then newest created item.
export const byWebflowListOrder = (
  a: { data: { displayDate?: Date; createdOn?: Date } },
  b: { data: { displayDate?: Date; createdOn?: Date } },
) =>
  (b.data.displayDate?.getTime() ?? -Infinity) - (a.data.displayDate?.getTime() ?? -Infinity) ||
  (b.data.createdOn?.getTime() ?? 0) - (a.data.createdOn?.getTime() ?? 0);

// The live post page shows the item's "Published On" date in the site's time
// zone (Webflow site setting: US/Arizona).
export const webflowPublishedDate = (d?: Date) =>
  d ? d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Phoenix" }) : "";
