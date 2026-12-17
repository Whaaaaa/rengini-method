// lib/holidays.ts
// Fetch Jewish holidays from Hebcal and convert them to LA-time intervals we can block.
// Simpler version: each holiday/Shabbat is a full LA day (00:00–23:59).

import { startOfDay, endOfDay } from "date-fns";
import { toZonedTime, fromZonedTime, formatInTimeZone } from "date-fns-tz";

type HebcalItem = {
  title: string;
  date: string;       // ISO (with tzid=America/Los_Angeles from Hebcal)
  category?: string;  // 'holiday', 'candles', 'havdalah', etc.
  subcat?: string;    // 'major', 'minor'...
  hebrew?: string;
};

export type HolidayInterval = {
  title: string;
  start: Date; // UTC instant
  end: Date;   // UTC instant
};

const TZ = "America/Los_Angeles";

/**
 * Fetch holiday items from Hebcal for a range (inclusive) in LA time.
 * We ask for: major holidays + Shabbat (candle times etc. come along for free,
 * but we only use the holiday/Shabbat entries).
 */
async function fetchHebcalItems(start: Date, end: Date): Promise<HebcalItem[]> {
  // Build YYYY-MM-DD in LA time
  const startStr = formatInTimeZone(start, TZ, "yyyy-MM-dd");
  const endStr = formatInTimeZone(end, TZ, "yyyy-MM-dd");

  const url = new URL("https://www.hebcal.com/hebcal");
  url.searchParams.set("v", "1");
  url.searchParams.set("cfg", "json");
  url.searchParams.set("maj", "on");
  url.searchParams.set("min", "off");
  url.searchParams.set("mod", "off");
  url.searchParams.set("nx", "off");
  url.searchParams.set("ss", "off");
  url.searchParams.set("mf", "on");
  url.searchParams.set("c", "on"); // Candle-lighting (we won't use directly)
  url.searchParams.set("start", startStr);
  url.searchParams.set("end", endStr);
  url.searchParams.set("tzid", TZ);

  const res = await fetch(url.toString(), { cache: "no-store" });
  if (!res.ok) throw new Error(`Hebcal ${res.status}`);
  const data = await res.json();
  return (data?.items ?? []) as HebcalItem[];
}

/**
 * Build holiday intervals as full LA days:
 * - For each item where category includes "holiday" or title === "Shabbat",
 *   we take that item's date, interpret it in LA, and block that entire LA day.
 */
export async function getHolidayIntervalsLA(
  start: Date,
  end: Date,
): Promise<HolidayInterval[]> {
  const items = await fetchHebcalItems(start, end);

  const intervals: HolidayInterval[] = [];

  for (const it of items) {
    const cat = (it.category || "").toLowerCase();

    // Only treat actual holidays or Shabbat as all-day
    if (!cat.includes("holiday") && it.title !== "Shabbat") continue;

    // Hebcal date is an ISO with tzid=America/Los_Angeles.
    // new Date(it.date) = correct UTC instant for that LA local date/time.
    const dUtc = new Date(it.date);

    // Convert that instant to LA wall time
    const la = toZonedTime(dUtc, TZ);

    // Full LA day for that date
    const startLa = startOfDay(la);
    const endLa = endOfDay(la);

    // Convert LA wall times back to UTC instants for storage/overlap checks
    const startUtc = fromZonedTime(startLa, TZ);
    const endUtc = fromZonedTime(endLa, TZ);

    intervals.push({
      title: it.title,
      start: startUtc,
      end: endUtc,
    });
  }

  return intervals;
}

/** overlap test */
export function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) {
  return aStart < bEnd && bStart < aEnd;
}
