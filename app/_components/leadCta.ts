"use client";

import type { LeadSource } from "@/lib/leadSources";

/**
 * Remembers the last call-to-action a visitor clicked so the contact form can
 * attribute the lead to it. Kept in sessionStorage so it survives a
 * navigation from another page (e.g. the header CTA on the booking page).
 */

const KEY = "rengini:lastCta";
export const LEAD_CTA_EVENT = "rengini:lead-cta";

export type LeadCtaDetail = {
  source: LeadSource;
  inquiryType?: "PARENT" | "SCHOOL";
};

export function recordLeadCta(detail: LeadCtaDetail) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(detail));
  } catch {
    /* storage unavailable — attribution is best-effort */
  }
  window.dispatchEvent(new CustomEvent<LeadCtaDetail>(LEAD_CTA_EVENT, { detail }));
}

export function readLeadCta(): LeadCtaDetail | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as LeadCtaDetail) : null;
  } catch {
    return null;
  }
}

export function clearLeadCta() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
