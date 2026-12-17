"use client";

import { useState } from "react";

const REFERRALS = [
  "BP Graphics",
  "The Voice of Lakewood",
  "Mishpacha",
  "Ami",
  "Community Weekly magazines",
  "Online community updates",
  "Flyer in Shuls",
  "In schools",
  "Word of mouth",
];

/** The original's pill-input contact form, wired to our existing /api/leads endpoint. */
export default function HomeContactForm() {
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setStatus("loading");
    setError("");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: f.get("name"),
          email: f.get("email"),
          phone: f.get("phone"),
          inquiryType: "PARENT",
          referralSource: f.get("referralSource"),
          message: f.get("message"),
          leadSource: "contact-form",
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Something went wrong.");
      setStatus("success");
      e.currentTarget.reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setStatus("error");
    }
  }

  if (status === "success") {
    return (
      <div className="rounded-[30px] bg-white/70 p-8 text-center">
        <p className="text-2xl font-extrabold">Thank you!</p>
        <p className="mt-2">We&apos;ll be in touch shortly to schedule your free consultation.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="rs-label" htmlFor="s-name">Name</label>
          <input id="s-name" name="name" required className="rs-input" placeholder="Your name" />
        </div>
        <div>
          <label className="rs-label" htmlFor="s-email">Email</label>
          <input id="s-email" name="email" type="email" required className="rs-input" placeholder="Your email" />
        </div>
        <div>
          <label className="rs-label" htmlFor="s-phone">Phone</label>
          <input id="s-phone" name="phone" type="tel" className="rs-input" placeholder="Your phone number" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr]">
        <div>
          <label className="rs-label" htmlFor="s-ref">How did you hear about us?</label>
          <select id="s-ref" name="referralSource" required className="rs-input" defaultValue="">
            <option value="" disabled>Select one…</option>
            {REFERRALS.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label className="rs-label" htmlFor="s-msg">Message</label>
          <input id="s-msg" name="message" className="rs-input" placeholder="Anything you'd like us to know…" />
        </div>
      </div>
      {status === "error" && <p className="text-sm font-semibold text-red-600">{error}</p>}
      <button type="submit" disabled={status === "loading"} className="rs-btn rs-btn--navy w-full justify-center py-3 text-base disabled:opacity-70">
        {status === "loading" ? "Sending…" : "Send now and we'll get right back to you →"}
      </button>
    </form>
  );
}
