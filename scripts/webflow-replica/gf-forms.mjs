// Swap the live Webflow forms (no backend off Webflow) for their Gravity Forms
// replacements (Partners for Pets replica). Used by gen-page.mjs (page forms)
// and gen-chrome.mjs (the footer "How Did We Do?" popup). Works on ported
// markup: the whole Webflow .w-form block (form + its success/error boxes)
// becomes a <GfEmbed>.
//
//   1098  How'd We Do? — "What Can We Improve?" step of the footer popup
//         (Webflow "Reputation Management": Name, Phone Number, Email, Message)
//   1099  General Information Request (/general-information-request and
//         /montgomery/general-information-request-montgomery: Name, Email, Subject, Message)
//   1100  Appointment Request (Montgomery) (/montgomery/appointment-request:
//         Name, Phone type, Phone, Email, Source, Current Patient, Reason For
//         Visit, two date + AM/PM choices — the Webflow form is also named
//         "General Information Request"; its Phone-Class field tells it apart)
export const GF = { reputation: 1098, general: 1099, appointment: 1100 };

const BLOCK = /<div class="w-form([^"]*)">\s*<form ([^>]*)>([\s\S]*?)<\/form>\s*<div class="success-message w-form-done">\s*<div>[^<]*<\/div><\/div>\s*<div class="(?:error-message )?w-form-fail">\s*<div>[^<]*<\/div><\/div><\/div>/g;

/** Returns [markup, number of forms replaced]. Every Webflow form must be a known one. */
export function swapForms(html) {
  let n = 0;
  const out = html.replace(BLOCK, (m, cls, attrs, inner) => {
    n++;
    if (/Reputation-Management/.test(attrs)) {
      // the popup keeps its heading + tagline (they sit inside the Webflow form); the GF follows
      const header = inner.match(/<div class="rm-modal-header">[\s\S]*?<\/div><\/div>/)?.[0];
      if (!header) throw new Error("rm form header not found");
      return `${header}<GfEmbed id={${GF.reputation}} title="What Can We Improve?" height={420} />`;
    }
    if (/name="Phone-Class"/.test(inner)) return `<div class="w-form${cls}"><GfEmbed id={${GF.appointment}} title="Appointment Request" height={900} /></div>`;
    if (/General-Information-Request/.test(attrs)) return `<div class="w-form${cls}"><GfEmbed id={${GF.general}} title="General Information Request" height={600} /></div>`;
    throw new Error(`unknown Webflow form: ${attrs.slice(0, 120)}`);
  });
  if (/<form [^>]*data-mailto-form|<form id="wf-form-/.test(out)) throw new Error("a Webflow form was not swapped (markup changed?)");
  return [out, n];
}
