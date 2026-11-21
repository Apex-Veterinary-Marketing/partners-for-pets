// The Montgomery location (Robison Hill Rd) — the live site's second Webflow
// "Practice Info- Montgomeries" CMS record, used by the /montgomery/* pages and
// Services Montgomery. Pike Road (the main practice) is src/data/site.ts.
// Values as published (Webflow site 62f1c781e6b906a2d5b39386, pulled 2026-11-20).
//
// Its call links dial callTrackingNumber and are marked data-tel-external, so
// check:links keeps site.ts's number as the site's one practice number.
import type { SiteInfo } from "./site";

export const montgomeryInfo: Pick<SiteInfo, "practiceName" | "phoneNumber" | "callTrackingNumber" | "address" | "addressLine2" | "mobileVet" | "hours" | "afterHours" | "mapEmbedLink"> = {
  practiceName: "Partners for Pets",
  phoneNumber: "(334) 264-2414",
  callTrackingNumber: "+13343669961",
  // Webflow keeps the whole address in Address Line 1 (Address Line 2 is empty).
  address: "1615 Robison Hill Road Montgomery, AL 36107",
  mobileVet: false,
  hours: '<p id="">Monday - Friday 7 am-5:30 pm</p><p id="">‍</p>',
  afterHours: "",
  mapEmbedLink:
    "https://www.google.com/maps/embed?pb=!1m14!1m8!1m3!1d210.636932090644!2d-86.27108415490903!3d32.36042372582361!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x888e81a19149e9b5%3A0xe934b876e91e7b80!2sPartners%20for%20Pets%20Veterinary%20Hospital!5e0!3m2!1sen!2sar!4v1662572703000!5m2!1sen!2sar",
};
