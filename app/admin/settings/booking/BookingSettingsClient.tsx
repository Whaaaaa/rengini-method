"use client";

import { useState, useTransition } from "react";
import type { BookingSettings } from "@/lib/booking";
import { cancelBookingAction, saveBookingSettingsAction } from "./actions";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type BookingRow = { id: number; name: string; phone: string; email: string; type: string; when: string };

const card = "rounded-2xl bg-white p-6 shadow-sm";
const cardStyle = { border: "1px solid var(--border)" };
const inputCls = "w-full rounded-xl border px-3 py-2 text-sm font-semibold outline-none focus:border-[var(--brand-teal-dark)]";

export default function BookingSettingsClient({ initial, bookings }: { initial: BookingSettings; bookings: BookingRow[] }) {
  const [s, setS] = useState(initial);
  // Hours are edited as text ("10:00-14:00, 19:00-21:00") and parsed on save.
  const [hoursText, setHoursText] = useState(() =>
    DAYS.map((_, i) => (initial.weeklyHours[String(i)] ?? []).join(", ")),
  );
  const [blockedText, setBlockedText] = useState(initial.blockedDates.join(", "));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function save() {
    setMsg(null);
    const weeklyHours: Record<string, string[]> = {};
    hoursText.forEach((t, i) => {
      weeklyHours[String(i)] = t.split(",").map((x) => x.trim()).filter(Boolean);
    });
    const blockedDates = blockedText.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean);
    start(async () => {
      try {
        const saved = await saveBookingSettingsAction({ ...s, weeklyHours, blockedDates });
        setS(saved);
        setHoursText(DAYS.map((_, i) => (saved.weeklyHours[String(i)] ?? []).join(", ")));
        setBlockedText(saved.blockedDates.join(", "));
        const dropped =
          Object.values(weeklyHours).flat().length - Object.values(saved.weeklyHours).flat().length;
        setMsg({ ok: true, text: dropped > 0 ? `Saved. ${dropped} time range(s) weren't in HH:MM-HH:MM format and were left out.` : "Saved." });
      } catch {
        setMsg({ ok: false, text: "Couldn't save. Please try again." });
      }
    });
  }

  const num = (key: "slotMinutes" | "weeklyCap" | "minNoticeHours" | "horizonDays", label: string, hint: string) => (
    <label className="block">
      <span className="text-xs font-black uppercase tracking-wide" style={{ color: "var(--muted)" }}>{label}</span>
      <input
        type="number"
        className={inputCls + " mt-1"}
        style={{ borderColor: "var(--border)", color: "var(--brand-navy)" }}
        value={s[key]}
        onChange={(e) => setS({ ...s, [key]: Number(e.target.value) })}
      />
      <span className="mt-1 block text-xs" style={{ color: "var(--muted)" }}>{hint}</span>
    </label>
  );

  return (
    <div className="space-y-6">
      <div className={card} style={cardStyle}>
        <label className="flex items-center gap-3 font-black" style={{ color: "var(--brand-navy)" }}>
          <input type="checkbox" className="h-5 w-5" checked={s.isEnabled} onChange={(e) => setS({ ...s, isEnabled: e.target.checked })} />
          Online booking is {s.isEnabled ? "on" : "off"}
        </label>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          When it&apos;s off, the website shows the &ldquo;we&apos;ll call you&rdquo; form instead of the calendar.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {num("weeklyCap", "Spots per week", "Online bookings allowed each Sunday–Saturday week.")}
          {num("slotMinutes", "Call length (min)", "Each booked call blocks this long.")}
          {num("minNoticeHours", "Minimum notice (hours)", "No bookings sooner than this.")}
          {num("horizonDays", "Book ahead (days)", "How far ahead people can book.")}
        </div>
      </div>

      <div className={card} style={cardStyle}>
        <h2 className="font-black" style={{ color: "var(--brand-navy)" }}>Weekly hours</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          24-hour times, separated by commas, e.g. <code>10:00-14:00, 19:00-21:00</code>. Leave a day empty to close it.
          Shabbos and Yom Tov are always closed. Your own lessons and consultations already on the calendar are skipped automatically.
        </p>
        <div className="mt-4 space-y-2">
          {DAYS.map((d, i) => (
            <div key={d} className="grid items-center gap-2 sm:grid-cols-[8rem_1fr]">
              <span className="text-sm font-black" style={{ color: "var(--brand-navy)" }}>{d}</span>
              <input
                className={inputCls}
                style={{ borderColor: "var(--border)", color: "var(--brand-navy)" }}
                value={hoursText[i]}
                placeholder={i === 6 ? "Closed (Shabbos)" : "Closed"}
                disabled={i === 6}
                onChange={(e) => setHoursText(hoursText.map((t, j) => (j === i ? e.target.value : t)))}
              />
            </div>
          ))}
        </div>
      </div>

      <div className={card} style={cardStyle}>
        <h2 className="font-black" style={{ color: "var(--brand-navy)" }}>Days off</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Dates with no bookings (vacations etc.), as YYYY-MM-DD separated by commas.</p>
        <input
          className={inputCls + " mt-3"}
          style={{ borderColor: "var(--border)", color: "var(--brand-navy)" }}
          value={blockedText}
          placeholder="2026-12-24, 2026-12-25"
          onChange={(e) => setBlockedText(e.target.value)}
        />
      </div>

      <div className="flex items-center gap-4">
        <button type="button" onClick={save} disabled={pending} className="btn-navy disabled:opacity-60">
          {pending ? "Saving…" : "Save booking settings"}
        </button>
        {msg && <span className="text-sm font-bold" style={{ color: msg.ok ? "#15803d" : "#b91c1c" }}>{msg.text}</span>}
      </div>

      <div className={card} style={cardStyle}>
        <h2 className="font-black" style={{ color: "var(--brand-navy)" }}>Upcoming online bookings</h2>
        {bookings.length === 0 ? (
          <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>None yet. New bookings also appear on your calendar and in Leads.</p>
        ) : (
          <ul className="mt-3 divide-y" style={{ borderColor: "var(--border)" }}>
            {bookings.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <div className="font-black" style={{ color: "var(--brand-navy)" }}>{b.when}</div>
                  <div className="text-sm" style={{ color: "var(--muted)" }}>
                    {b.type} · {b.name} · <a className="underline" href={`tel:${b.phone}`}>{b.phone}</a> · {b.email}
                  </div>
                </div>
                <button
                  type="button"
                  className="rounded-full border px-3 py-1 text-xs font-black"
                  style={{ borderColor: "var(--border)", color: "#b91c1c" }}
                  onClick={() => {
                    if (confirm(`Cancel ${b.name}'s call? The slot opens up again. (No email is sent to them.)`)) {
                      start(() => cancelBookingAction(b.id));
                    }
                  }}
                >
                  Cancel
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
