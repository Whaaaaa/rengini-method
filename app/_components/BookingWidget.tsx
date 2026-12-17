"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { LeadSource } from "@/lib/leadSources";
import { REFERRAL_GROUPS } from "@/lib/referralOptions";
import { readLeadCta, clearLeadCta } from "./leadCta";

/**
 * Public booking calendar: pick a day and time, then leave contact details.
 *
 * Styling comes from CSS custom properties so every page design can theme it:
 *   --bw-surface, --bw-text, --bw-muted, --bw-border, --bw-accent,
 *   --bw-accent-text, --bw-chip, --bw-radius, --bw-font
 * Defaults suit a dark navy panel.
 */

type Availability = {
  enabled: boolean;
  timeZone: string;
  slotMinutes: number;
  weeklyCap: number;
  thisWeekRemaining: number;
  days: { date: string; slots: string[] }[];
};

type Props = {
  inquiryType: "PARENT";
  /** Fixed attribution; otherwise the last CTA clicked, then `defaultSource`. */
  source?: LeadSource;
  defaultSource?: LeadSource;
  /** Shown instead of the calendar when no times are open or it can't load. */
  fallback?: React.ReactNode;
  submitLabel?: string;
  className?: string;
  /** Hides the "N spots left" line (when the page already says it). */
  hideScarcity?: boolean;
};

const css = `
.bw{--_surface:var(--bw-surface,rgba(255,255,255,.07));--_text:var(--bw-text,#fff);--_muted:var(--bw-muted,rgba(255,255,255,.68));
--_border:var(--bw-border,rgba(255,255,255,.18));--_accent:var(--bw-accent,#e8a830);--_accent-text:var(--bw-accent-text,#0f2848);
--_chip:var(--bw-chip,rgba(255,255,255,.06));--_radius:var(--bw-radius,12px);color:var(--_text);font-family:var(--bw-font,inherit);
contain:inline-size;min-width:0;max-width:100%}
.bw *{box-sizing:border-box}
.bw-scarce{display:flex;align-items:center;gap:.5rem;font-size:.85rem;font-weight:800;margin-bottom:.9rem}
.bw-dot{width:.55rem;height:.55rem;border-radius:999px;background:#ef4444;box-shadow:0 0 0 4px rgba(239,68,68,.2);flex:none}
.bw-label{display:block;font-size:.72rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--_muted);margin:0 0 .45rem}
.bw-daynav{display:flex;align-items:stretch;gap:.4rem}
.bw-days{flex:1;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:.4rem;min-width:0}
.bw-arrow{flex:none;width:2rem;border-radius:var(--_radius);border:1.5px solid var(--_border);background:var(--_chip);color:var(--_text);font:inherit;font-size:1.1rem;font-weight:900;cursor:pointer}
.bw-arrow:disabled{opacity:.3;cursor:default}
.bw-day{min-width:0;text-align:center;padding:.45rem .2rem;border-radius:var(--_radius);border:1.5px solid var(--_border);background:var(--_chip);color:var(--_text);cursor:pointer;font:inherit}
.bw-day b{display:block;font-size:1.1rem;line-height:1.2}
.bw-day small{display:block;font-size:.7rem;font-weight:700;color:var(--_muted);text-transform:uppercase;letter-spacing:.04em}
.bw-day[aria-pressed=true]{background:var(--_accent);border-color:var(--_accent);color:var(--_accent-text)}
.bw-day[aria-pressed=true] small{color:inherit;opacity:.8}
.bw-times{display:grid;grid-template-columns:repeat(auto-fill,minmax(5.4rem,1fr));gap:.45rem;margin-top:.6rem}
.bw-time{padding:.6rem .3rem;border-radius:var(--_radius);border:1.5px solid var(--_border);background:var(--_chip);color:var(--_text);font:inherit;font-weight:800;font-size:.9rem;cursor:pointer}
.bw-time:hover,.bw-day:hover{border-color:var(--_accent)}
.bw-tz{font-size:.75rem;font-weight:600;color:var(--_muted);margin-top:.7rem}
.bw-picked{display:flex;justify-content:space-between;align-items:center;gap:.75rem;padding:.75rem .9rem;border-radius:var(--_radius);background:var(--_chip);border:1.5px solid var(--_accent);margin-bottom:1rem}
.bw-picked strong{display:block;font-size:.95rem}
.bw-picked span{font-size:.75rem;color:var(--_muted);font-weight:600}
.bw-link{background:none;border:0;color:var(--_text);text-decoration:underline;font:inherit;font-size:.8rem;font-weight:700;cursor:pointer;padding:0;white-space:nowrap}
.bw-grid{display:grid;gap:.8rem}
@media(min-width:520px){.bw-grid.two{grid-template-columns:1fr 1fr}}
.bw-input{width:100%;padding:.65rem .85rem;border-radius:var(--_radius);border:1.5px solid var(--_border);background:var(--_surface);color:var(--_text);font:inherit;font-size:.9rem;outline:none}
.bw-input:focus{border-color:var(--_accent)}
.bw-input option,.bw-input optgroup{color:#1a3d6b;background:#fff}
.bw-submit{width:100%;margin-top:1rem;padding:.85rem 1rem;border:0;border-radius:var(--_radius);background:var(--_accent);color:var(--_accent-text);font:inherit;font-weight:900;font-size:1rem;cursor:pointer}
.bw-submit:disabled{opacity:.6;cursor:wait}
.bw-err{color:#fca5a5;font-weight:700;font-size:.85rem;margin-top:.6rem}
.bw-light .bw-err{color:#b91c1c}
.bw-skel{height:9rem;border-radius:var(--_radius);background:linear-gradient(90deg,var(--_chip),var(--_border),var(--_chip));background-size:200% 100%;animation:bwskel 1.2s infinite}
@keyframes bwskel{to{background-position:-200% 0}}
.bw-done{text-align:center;padding:1rem .5rem}
.bw-done .big{font-size:2.2rem}
.bw-done h3{font-size:1.25rem;font-weight:900;margin:.4rem 0}
.bw-done p{color:var(--_muted);font-weight:600;font-size:.9rem;margin:.3rem 0}
.bw-hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
`;

const DAYS_PER_PAGE = 5;

function localTz() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Los_Angeles";
  } catch {
    return "America/Los_Angeles";
  }
}

const fmt = (iso: string, tz: string, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-US", { timeZone: tz, ...opts }).format(new Date(iso));

function tzLabel(tz: string) {
  try {
    const part = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "long" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName");
    return part?.value ?? tz;
  } catch {
    return tz;
  }
}

export default function BookingWidget({
  inquiryType,
  source,
  defaultSource = "booking-contact",
  fallback,
  submitLabel,
  className = "",
  hideScarcity = false,
}: Props) {
  const [data, setData] = useState<Availability | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [tz, setTz] = useState("America/Los_Angeles");
  const [day, setDay] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [slot, setSlot] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState("");
  const [bookedWhen, setBookedWhen] = useState("");
  const uid = useId();
  const fid = (n: string) => `${uid}-${n}`;

  async function load() {
    try {
      const res = await fetch("/api/booking/slots", { cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setData((await res.json()) as Availability);
    } catch {
      setLoadFailed(true);
    }
  }

  useEffect(() => {
    setTz(localTz());
    load();
  }, []);

  // Regroup open slots by the visitor's own calendar day.
  const days = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const d of data?.days ?? []) {
      for (const s of d.slots) {
        const key = fmt(s, tz, { year: "numeric", month: "2-digit", day: "2-digit" });
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(s);
      }
    }
    return [...map.entries()].map(([key, slots]) => ({ key, slots: slots.sort() }));
  }, [data, tz]);

  useEffect(() => {
    if (days.length && !days.some((d) => d.key === day)) setDay(days[0].key);
  }, [days, day]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!slot) return;
    setStatus("sending");
    setError("");
    const f = e.currentTarget;
    const val = (n: string) => (f.elements.namedItem(n) as HTMLInputElement | null)?.value ?? "";
    try {
      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          inquiryType,
          startsAt: slot,
          name: val("name"),
          email: val("email"),
          phone: val("phone"),
          referralSource: val("referralSource"),
          details: val("details"),
          website: val("website"),
          timeZone: tz,
          leadSource: source ?? readLeadCta()?.source ?? defaultSource,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "Something went wrong. Please try again.");
        setStatus("idle");
        if (res.status === 409) {
          setSlot(null);
          load();
        }
        return;
      }
      clearLeadCta();
      setBookedWhen(fmt(slot, tz, { weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" }));
      setStatus("done");
    } catch {
      setError("Network error. Please try again.");
      setStatus("idle");
    }
  }

  const style = <style dangerouslySetInnerHTML={{ __html: css }} />;

  if (loadFailed || (data && (!data.enabled || days.length === 0))) {
    return (
      <div className={`bw ${className}`}>
        {style}
        <p style={{ fontWeight: 700, marginBottom: "1rem", color: "var(--_muted)" }}>
          {loadFailed
            ? "The calendar didn't load. Leave your details and we'll call you to set a time."
            : "All online times are taken right now. Leave your details and we'll call you to find a time."}
        </p>
        {fallback}
      </div>
    );
  }

  if (!data) {
    return (
      <div className={`bw ${className}`} aria-busy="true">
        {style}
        <div className="bw-skel" />
      </div>
    );
  }

  if (status === "done") {
    return (
      <div className={`bw ${className}`}>
        {style}
        <div className="bw-done" role="status">
          <div className="big">🎉</div>
          <h3>You&apos;re booked!</h3>
          <p><strong style={{ color: "var(--_text)" }}>{bookedWhen}</strong></p>
          <p>Malky will call you then. A confirmation with a calendar invite is on its way to your inbox.</p>
          {<p>Please check that email: there&apos;s one quick step to do before the call.</p>}
        </div>
      </div>
    );
  }

  const remaining = data.thisWeekRemaining;
  const current = days.find((d) => d.key === day) ?? days[0];
  const pageCount = Math.ceil(days.length / DAYS_PER_PAGE);
  const pageDays = days.slice(page * DAYS_PER_PAGE, page * DAYS_PER_PAGE + DAYS_PER_PAGE);
  const goPage = (p: number) => {
    setPage(p);
    setDay(days[p * DAYS_PER_PAGE]?.key ?? null);
  };

  return (
    <div className={`bw ${className}`}>
      {style}
      {!hideScarcity && (
        <div className="bw-scarce">
          <span className="bw-dot" aria-hidden="true" />
          {remaining > 0
            ? `Only ${remaining} consultation ${remaining === 1 ? "spot" : "spots"} left this week`
            : "This week is full. Next openings below."}
        </div>
      )}

      {error && !slot && <p className="bw-err" role="alert" style={{ marginBottom: ".8rem" }}>{error}</p>}
      {!slot ? (
        <>
          <span className="bw-label">1. Choose a day</span>
          <div className="bw-daynav">
          <button type="button" className="bw-arrow" aria-label="Earlier dates" disabled={page === 0} onClick={() => goPage(page - 1)}>‹</button>
          <div className="bw-days" role="group" aria-label="Available days">
            {pageDays.map((d) => (
              <button
                key={d.key}
                type="button"
                className="bw-day"
                aria-pressed={d.key === current.key}
                onClick={() => setDay(d.key)}
              >
                <small>{fmt(d.slots[0], tz, { weekday: "short" })}</small>
                <b>{fmt(d.slots[0], tz, { day: "numeric" })}</b>
                <small>{fmt(d.slots[0], tz, { month: "short" })}</small>
              </button>
            ))}
          </div>
          <button type="button" className="bw-arrow" aria-label="Later dates" disabled={page >= pageCount - 1} onClick={() => goPage(page + 1)}>›</button>
          </div>
          <span className="bw-label" style={{ marginTop: ".9rem" }}>2. Choose a time</span>
          <div className="bw-times">
            {current.slots.map((s) => (
              <button key={s} type="button" className="bw-time" onClick={() => setSlot(s)}>
                {fmt(s, tz, { hour: "numeric", minute: "2-digit" })}
              </button>
            ))}
          </div>
          <p className="bw-tz">
            {data.slotMinutes}-minute phone call · Times shown in {tzLabel(tz)}
          </p>
        </>
      ) : (
        <form onSubmit={submit}>
          <div className="bw-picked">
            <div>
              <strong>{fmt(slot, tz, { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</strong>
              <span>{data.slotMinutes}-minute phone call with Malky</span>
            </div>
            <button type="button" className="bw-link" onClick={() => setSlot(null)}>Change</button>
          </div>

          <div className="bw-grid two">
            <div>
              <label className="bw-label" htmlFor={fid("name")}>Your name *</label>
              <input className="bw-input" id={fid("name")} name="name" required autoComplete="name" />
            </div>
            <div>
              <label className="bw-label" htmlFor={fid("phone")}>Phone (we&apos;ll call you) *</label>
              <input className="bw-input" id={fid("phone")} name="phone" type="tel" required autoComplete="tel" />
            </div>
          </div>
          <div className="bw-grid" style={{ marginTop: ".8rem" }}>
            <div>
              <label className="bw-label" htmlFor={fid("email")}>Email *</label>
              <input className="bw-input" id={fid("email")} name="email" type="email" required autoComplete="email" />
            </div>
            <div>
              <label className="bw-label" htmlFor={fid("ref")}>How did you hear about us? *</label>
              <select className="bw-input" id={fid("ref")} name="referralSource" required defaultValue="">
                <option value="" disabled>Select an option…</option>
                {REFERRAL_GROUPS.map((g) => (
                  <optgroup key={g.group} label={g.group}>
                    {g.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
            <div>
              <label className="bw-label" htmlFor={fid("details")}>
                Your child&apos;s age or grade, and what&apos;s been hard
              </label>
              <textarea
                className="bw-input"
                id={fid("details")}
                name="details"
                rows={2}
                placeholder="e.g. 9 years old, 3rd grade, still sounds out every word (optional)"
              />
            </div>
          </div>
          <div className="bw-hp" aria-hidden="true">
            <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          {error && <p className="bw-err" role="alert">{error}</p>}
          <button type="submit" className="bw-submit" disabled={status === "sending"}>
            {status === "sending" ? "Booking…" : submitLabel ?? "Book my free consultation →"}
          </button>
        </form>
      )}
    </div>
  );
}
