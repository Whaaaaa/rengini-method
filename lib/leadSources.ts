/**
 * Where on the site a lead came from. Stored on `leads.lead_source` so the
 * admin can see which form or call-to-action actually converts.
 *
 * - "hero-form" is the short form in the homepage hero.
 * - Every other value is the CTA the visitor last clicked before submitting
 *   the main contact form ("contact-form" when no CTA was clicked, e.g. they
 *   scrolled there or arrived from another page).
 */
export const LEAD_SOURCES = {
  "hero-form": "Homepage hero form",
  "contact-form": "Contact form (scrolled / direct)",
  "header": "Header \"Free consultation\" button",
  "sticky-bar": "Sticky consultation bar",
  "paths": "\"Who is this for\" cards",
  "program-card": "Program card button",
  "band-programs": "CTA band after Programs",
  "how-it-works": "How it Works button",
  "band-method": "CTA band after The Method",
  "band-testimonials": "CTA band after Testimonials",
  "about": "About \"Work with Malky\" button",
  "pain-cards": "\"Does this sound familiar?\" cards",
  "faq": "Parent FAQ button",
  "booking-hero": "Homepage hero booking calendar",
  "booking-contact": "Homepage bottom booking calendar",
  "home-booking": "Homepage booking calendar",
  "sample-booking": "Homepage booking calendar (before launch)",
  "teacher-booking": "Become a Teacher booking calendar (retired)",
  "teacher-page": "Become a Teacher page button (retired)",
  "school-form": "For Schools briefing request",
} as const;

export type LeadSource = keyof typeof LEAD_SOURCES;

export function isLeadSource(value: unknown): value is LeadSource {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(LEAD_SOURCES, value);
}

export function leadSourceLabel(value: string | null | undefined): string {
  if (!value) return "Unknown (before tracking)";
  return isLeadSource(value) ? LEAD_SOURCES[value] : value;
}
