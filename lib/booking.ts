// lib/booking.ts
// The public consultation booking calendar: settings, open-slot calculation,
// creating and cancelling bookings.

import { randomBytes } from "crypto";
import { and, eq, gte, gt, isNotNull, isNull, lt } from "drizzle-orm";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { db } from "@/db";
import {
  appointments,
  bookingSettings,
  consultationBookings,
  consultationContacts,
  consultations,
  leads,
} from "@/db/schema";

export const BOOKING_TZ = "America/Los_Angeles";
const DAY_MS = 86_400_000;
const MIN_MS = 60_000;

export type BookingInquiryType = "PARENT";
export const BOOKING_INQUIRY_TYPES: readonly BookingInquiryType[] = ["PARENT"];

/** Weekday ("0" = Sunday) → list of "HH:MM-HH:MM" ranges, in BOOKING_TZ. */
export type WeeklyHours = Record<string, string[]>;

export type BookingSettings = {
  isEnabled: boolean;
  weeklyHours: WeeklyHours;
  slotMinutes: number;
  weeklyCap: number;
  minNoticeHours: number;
  horizonDays: number;
  blockedDates: string[];
};

// Assumed defaults until the owner sets her real hours in Admin → Settings → Booking.
export const DEFAULT_WEEKLY_HOURS: WeeklyHours = {
  "0": ["10:00-13:00"],
  "1": ["10:00-14:00", "19:00-21:00"],
  "2": ["10:00-14:00", "19:00-21:00"],
  "3": ["10:00-14:00", "19:00-21:00"],
  "4": ["10:00-14:00", "19:00-21:00"],
  "5": [],
  "6": [],
};

export const DEFAULT_BOOKING_SETTINGS: BookingSettings = {
  isEnabled: true,
  weeklyHours: DEFAULT_WEEKLY_HOURS,
  slotMinutes: 30,
  weeklyCap: 10,
  minNoticeHours: 12,
  horizonDays: 21,
  blockedDates: [],
};

const RANGE_RE = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-4]):([0-5]\d)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

export function isValidRange(range: string) {
  if (!RANGE_RE.test(range)) return false;
  const [a, b] = range.split("-");
  return toMinutes(a) < toMinutes(b);
}

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  try {
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/** Cleans up settings from the admin form or the database. */
export function normalizeSettings(input: Partial<BookingSettings>): BookingSettings {
  const d = DEFAULT_BOOKING_SETTINGS;
  const hours: WeeklyHours = {};
  for (let i = 0; i < 7; i++) {
    const list = input.weeklyHours?.[String(i)];
    hours[String(i)] = Array.isArray(list)
      ? list.map((r) => String(r).replace(/\s+/g, "")).filter(isValidRange)
      : d.weeklyHours[String(i)];
  }
  const int = (v: unknown, fallback: number, min: number, max: number) => {
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  return {
    isEnabled: input.isEnabled ?? d.isEnabled,
    weeklyHours: hours,
    slotMinutes: int(input.slotMinutes, d.slotMinutes, 10, 120),
    weeklyCap: int(input.weeklyCap, d.weeklyCap, 0, 200),
    minNoticeHours: int(input.minNoticeHours, d.minNoticeHours, 0, 336),
    horizonDays: int(input.horizonDays, d.horizonDays, 1, 90),
    blockedDates: Array.isArray(input.blockedDates)
      ? [...new Set(input.blockedDates.filter((x) => DATE_RE.test(String(x))))].sort()
      : d.blockedDates,
  };
}

export async function getBookingSettings(): Promise<BookingSettings> {
  try {
    const [row] = await db.select().from(bookingSettings).orderBy(bookingSettings.id).limit(1);
    if (!row) return DEFAULT_BOOKING_SETTINGS;
    return normalizeSettings({
      isEnabled: row.isEnabled,
      weeklyHours: parseJson<WeeklyHours>(row.weeklyHours, DEFAULT_WEEKLY_HOURS),
      slotMinutes: row.slotMinutes,
      weeklyCap: row.weeklyCap,
      minNoticeHours: row.minNoticeHours,
      horizonDays: row.horizonDays,
      blockedDates: parseJson<string[]>(row.blockedDates, []),
    });
  } catch (err) {
    // Table not created yet (first boot) — fall back to defaults.
    console.error("[booking] settings read failed, using defaults:", err);
    return DEFAULT_BOOKING_SETTINGS;
  }
}

export async function saveBookingSettings(input: Partial<BookingSettings>) {
  const s = normalizeSettings(input);
  const values = {
    isEnabled: s.isEnabled,
    weeklyHours: JSON.stringify(s.weeklyHours),
    slotMinutes: s.slotMinutes,
    weeklyCap: s.weeklyCap,
    minNoticeHours: s.minNoticeHours,
    horizonDays: s.horizonDays,
    blockedDates: JSON.stringify(s.blockedDates),
    updatedAt: new Date(),
  };
  const [row] = await db.select({ id: bookingSettings.id }).from(bookingSettings).orderBy(bookingSettings.id).limit(1);
  if (row) await db.update(bookingSettings).set(values).where(eq(bookingSettings.id, row.id));
  else await db.insert(bookingSettings).values(values);
  return s;
}

/* ── Calendar helpers (all "dates" are YYYY-MM-DD in BOOKING_TZ) ── */

function addDays(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

function weekday(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** Sunday that starts the week containing `date`. */
export function weekStartOf(date: string) {
  return addDays(date, -weekday(date));
}

function localDate(instant: Date) {
  return formatInTimeZone(instant, BOOKING_TZ, "yyyy-MM-dd");
}

function atLocal(date: string, hhmm: string) {
  return fromZonedTime(`${date}T${hhmm}:00`, BOOKING_TZ);
}

function hhmm(totalMinutes: number) {
  return `${String(Math.floor(totalMinutes / 60)).padStart(2, "0")}:${String(totalMinutes % 60).padStart(2, "0")}`;
}

type HebcalItem = { title: string; date: string; category?: string; yomtov?: boolean };

/** Shabbos and Yom Tov days (no bookings), as local dates. Cached for 6 hours. */
async function restDays(startDate: string, endDate: string): Promise<Set<string>> {
  const out = new Set<string>();
  try {
    const url = new URL("https://www.hebcal.com/hebcal");
    url.searchParams.set("v", "1");
    url.searchParams.set("cfg", "json");
    url.searchParams.set("maj", "on");
    url.searchParams.set("min", "off");
    url.searchParams.set("mod", "off");
    url.searchParams.set("nx", "off");
    url.searchParams.set("ss", "off");
    url.searchParams.set("mf", "off");
    url.searchParams.set("c", "off");
    url.searchParams.set("start", startDate);
    url.searchParams.set("end", endDate);
    url.searchParams.set("tzid", BOOKING_TZ);
    const res = await fetch(url.toString(), { next: { revalidate: 21600 } });
    if (res.ok) {
      const data = (await res.json()) as { items?: HebcalItem[] };
      for (const it of data.items ?? []) {
        if (it.yomtov) out.add(it.date.slice(0, 10));
      }
    }
  } catch (err) {
    console.error("[booking] Hebcal lookup failed:", err);
  }
  // Shabbos is always blocked, whether or not Hebcal answered.
  for (let d = startDate; d <= endDate; d = addDays(d, 1)) {
    if (weekday(d) === 6) out.add(d);
  }
  return out;
}

/** A booking holds its slot while it isn't cancelled and its consultation still exists. */
const activeBooking = and(isNull(consultationBookings.canceledAt), isNotNull(consultationBookings.consultationId));

export type Availability = {
  enabled: boolean;
  timeZone: string;
  slotMinutes: number;
  weeklyCap: number;
  /** Spots left in the current week (Sunday–Saturday). */
  thisWeekRemaining: number;
  /** Week start date → spots left that week. */
  weeks: Record<string, number>;
  days: { date: string; slots: string[] }[];
};

export async function getAvailability(now = new Date()): Promise<Availability> {
  const s = await getBookingSettings();
  const today = localDate(now);
  const lastDate = addDays(today, s.horizonDays);
  const rangeStart = atLocal(weekStartOf(today), "00:00");
  const rangeEnd = atLocal(addDays(weekStartOf(lastDate), 7), "00:00");
  const earliest = new Date(now.getTime() + s.minNoticeHours * 60 * MIN_MS);

  const [bookings, consults, appts, rest] = await Promise.all([
    db
      .select({ startsAt: consultationBookings.startsAt, endsAt: consultationBookings.endsAt })
      .from(consultationBookings)
      .where(and(activeBooking, gte(consultationBookings.startsAt, rangeStart), lt(consultationBookings.startsAt, rangeEnd))),
    db
      .select({ occurredAt: consultations.occurredAt })
      .from(consultations)
      .where(and(gte(consultations.occurredAt, new Date(rangeStart.getTime() - DAY_MS)), lt(consultations.occurredAt, rangeEnd))),
    // Lessons already on the calendar.
    db
      .select({ startsAt: appointments.startsAt, endsAt: appointments.endsAt })
      .from(appointments)
      .where(and(lt(appointments.startsAt, rangeEnd), gt(appointments.endsAt, rangeStart))),
    restDays(today, lastDate),
  ]);

  const busy: [number, number][] = [
    ...bookings.map((b) => [b.startsAt.getTime(), b.endsAt.getTime()] as [number, number]),
    // Manually logged consultations have no length; treat each as one slot long.
    ...consults.map((c) => [c.occurredAt.getTime(), c.occurredAt.getTime() + s.slotMinutes * MIN_MS] as [number, number]),
    ...appts.map((a) => [a.startsAt.getTime(), a.endsAt.getTime()] as [number, number]),
  ];

  const booked: Record<string, number> = {};
  for (const b of bookings) {
    const wk = weekStartOf(localDate(b.startsAt));
    booked[wk] = (booked[wk] ?? 0) + 1;
  }
  const weeks: Record<string, number> = {};
  for (let wk = weekStartOf(today); wk <= weekStartOf(lastDate); wk = addDays(wk, 7)) {
    weeks[wk] = Math.max(0, s.weeklyCap - (booked[wk] ?? 0));
  }

  const blocked = new Set(s.blockedDates);
  const days: Availability["days"] = [];
  if (s.isEnabled) {
    for (let date = today; date <= lastDate; date = addDays(date, 1)) {
      if (blocked.has(date) || rest.has(date)) continue;
      if ((weeks[weekStartOf(date)] ?? 0) <= 0) continue;
      const slots: string[] = [];
      for (const range of s.weeklyHours[String(weekday(date))] ?? []) {
        const [a, b] = range.split("-").map(toMinutes);
        for (let m = a; m + s.slotMinutes <= b; m += s.slotMinutes) {
          const start = atLocal(date, hhmm(m));
          const t0 = start.getTime();
          const t1 = t0 + s.slotMinutes * MIN_MS;
          if (start < earliest) continue;
          if (busy.some(([b0, b1]) => t0 < b1 && b0 < t1)) continue;
          slots.push(start.toISOString());
        }
      }
      if (slots.length) days.push({ date, slots: [...new Set(slots)].sort() });
    }
  }

  return {
    enabled: s.isEnabled,
    timeZone: BOOKING_TZ,
    slotMinutes: s.slotMinutes,
    weeklyCap: s.weeklyCap,
    thisWeekRemaining: weeks[weekStartOf(today)] ?? 0,
    weeks,
    days,
  };
}

/* ── Creating and cancelling bookings ──────────────────────────── */

export type NewBooking = {
  inquiryType: BookingInquiryType;
  startsAt: string; // ISO instant, must be one of the open slots
  name: string;
  email: string;
  phone: string;
  referralSource: string;
  details?: string; // child's age/grade and anything else they shared
  timeZone?: string;
  leadSource?: string | null;
};

export type BookingRecord = typeof consultationBookings.$inferSelect;

export class BookingError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

export function isValidTimeZone(tz: unknown): tz is string {
  if (typeof tz !== "string" || !tz || tz.length > 64) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export async function createBooking(input: NewBooking): Promise<BookingRecord> {
  const availability = await getAvailability();
  const start = new Date(input.startsAt);
  if (Number.isNaN(start.getTime())) throw new BookingError("Please choose a time.");
  const iso = start.toISOString();
  if (!availability.days.some((d) => d.slots.includes(iso))) {
    throw new BookingError("Sorry, that time was just taken. Please choose another time.", 409);
  }
  const end = new Date(start.getTime() + availability.slotMinutes * MIN_MS);
  const whenLA = formatInTimeZone(start, BOOKING_TZ, "EEE, MMM d 'at' h:mm a zzz");

  const message = [
    `Booked an online consultation for ${whenLA}.`,
    input.details?.trim() ? `\n${input.details.trim()}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  const [lead] = await db
    .insert(leads)
    .values({
      name: input.name,
      email: input.email,
      phone: input.phone,
      referralSource: input.referralSource,
      message,
      inquiryType: input.inquiryType,
      status: "CONSULTATION_SCHEDULED",
      leadSource: input.leadSource ?? null,
    })
    .returning();

  // Reuse the consultation contact with this phone number, if there is one.
  const role = "PARENT";
  const [existing] = await db
    .select()
    .from(consultationContacts)
    .where(eq(consultationContacts.phone, input.phone))
    .limit(1);
  let contactId: number;
  if (existing) {
    contactId = existing.id;
    await db
      .update(consultationContacts)
      .set({ fullName: input.name, email: input.email, updatedAt: new Date() })
      .where(eq(consultationContacts.id, existing.id));
  } else {
    const [c] = await db
      .insert(consultationContacts)
      .values({ fullName: input.name, role, phone: input.phone, email: input.email })
      .returning({ id: consultationContacts.id });
    contactId = c.id;
  }

  const [consultation] = await db
    .insert(consultations)
    .values({
      contactId,
      leadId: lead.id,
      occurredAt: start,
      channel: "PHONE",
      summary: "Online booking: parent consultation",
      notes: input.details?.trim() || null,
    })
    .returning({ id: consultations.id });

  const [booking] = await db
    .insert(consultationBookings)
    .values({
      consultationId: consultation.id,
      leadId: lead.id,
      inquiryType: input.inquiryType,
      name: input.name,
      email: input.email,
      phone: input.phone,
      startsAt: start,
      endsAt: end,
      bookerTimeZone: isValidTimeZone(input.timeZone) ? input.timeZone : null,
      cancelToken: randomBytes(24).toString("hex"),
    })
    .returning();

  // Two people submitting the same slot at once: the earlier booking wins.
  const [clash] = await db
    .select({ id: consultationBookings.id })
    .from(consultationBookings)
    .where(
      and(
        activeBooking,
        lt(consultationBookings.startsAt, end),
        gt(consultationBookings.endsAt, start),
        lt(consultationBookings.id, booking.id),
      ),
    )
    .limit(1);
  if (clash) {
    await db.delete(consultationBookings).where(eq(consultationBookings.id, booking.id));
    await db.delete(consultations).where(eq(consultations.id, consultation.id));
    await db.delete(leads).where(eq(leads.id, lead.id));
    throw new BookingError("Sorry, that time was just taken. Please choose another time.", 409);
  }

  return booking;
}

export async function findBookingByToken(token: string): Promise<BookingRecord | null> {
  if (!/^[a-f0-9]{48}$/.test(token)) return null;
  const [row] = await db
    .select()
    .from(consultationBookings)
    .where(eq(consultationBookings.cancelToken, token))
    .limit(1);
  return row ?? null;
}

/** Cancels a booking and frees its slot. Returns false if it was already cancelled. */
export async function cancelBooking(booking: BookingRecord): Promise<boolean> {
  if (booking.canceledAt) return false;
  const [updated] = await db
    .update(consultationBookings)
    .set({ canceledAt: new Date() })
    .where(and(eq(consultationBookings.id, booking.id), isNull(consultationBookings.canceledAt)))
    .returning({ id: consultationBookings.id });
  if (!updated) return false;
  if (booking.consultationId) {
    await db.delete(consultations).where(eq(consultations.id, booking.consultationId));
  }
  if (booking.leadId) {
    await db
      .update(leads)
      .set({ status: "NEW" })
      .where(and(eq(leads.id, booking.leadId), eq(leads.status, "CONSULTATION_SCHEDULED")));
  }
  return true;
}

/** Upcoming bookings that are still on, soonest first (admin list + reminders). */
export async function upcomingBookings(from = new Date(), until?: Date) {
  return db
    .select()
    .from(consultationBookings)
    .where(
      and(
        activeBooking,
        gte(consultationBookings.startsAt, from),
        until ? lt(consultationBookings.startsAt, until) : undefined,
      ),
    )
    .orderBy(consultationBookings.startsAt);
}

export async function markReminderSent(id: number) {
  await db
    .update(consultationBookings)
    .set({ reminderSentAt: new Date() })
    .where(eq(consultationBookings.id, id));
}

/** "Monday, December 1 at 10:30 AM PST" in the given zone. */
export function formatWhen(instant: Date, timeZone: string = BOOKING_TZ) {
  return formatInTimeZone(instant, isValidTimeZone(timeZone) ? timeZone : BOOKING_TZ, "EEEE, MMMM d 'at' h:mm a zzz");
}
