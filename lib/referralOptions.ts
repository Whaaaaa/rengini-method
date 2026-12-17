/** "How did you hear about us?" choices, shared by every public form and its API. */
export const REFERRAL_GROUPS = [
  { group: "Magazines", options: ["BP Graphics", "The Voice of Lakewood", "Mishpacha", "Ami", "Community Weekly magazines"] },
  { group: "Other", options: ["Online community updates", "Flyer in Shuls", "In schools", "Word of mouth"] },
] as const;

export const REFERRAL_OPTIONS: readonly string[] = REFERRAL_GROUPS.flatMap((g) => g.options);

export function isReferralOption(value: unknown): value is string {
  return typeof value === "string" && REFERRAL_OPTIONS.includes(value);
}
