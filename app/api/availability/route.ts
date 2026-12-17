// app/api/availability/route.ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { appointments } from "@/db/schema";
import { and, lt, gt, eq } from "drizzle-orm";
import { fromZonedTime } from "date-fns-tz";
import { requireApiUser } from "@/lib/authz";

const TZ = "America/Los_Angeles";
const SLOT_LENGTH_MIN = 15;

// Same helper as in intake route
function laDateAtTimeToUtc(dayUtc: Date, hhmm: string): Date {
  const [hour, minute] = hhmm.split(":").map(Number);

  const year = dayUtc.getUTCFullYear();
  const month = dayUtc.getUTCMonth(); // 0-based
  const day = dayUtc.getUTCDate();

  const laWallTime = new Date(year, month, day, hour, minute);
  return fromZonedTime(laWallTime, TZ);
}

function generateSlots(startHHMM: string, endHHMM: string): string[] {
  const [startH, startM] = startHHMM.split(":").map(Number);
  const [endH, endM] = endHHMM.split(":").map(Number);

  const startTotal = startH * 60 + startM;
  const endTotal = endH * 60 + endM;

  const slots: string[] = [];
  const lastStart = endTotal - SLOT_LENGTH_MIN; // last start so slot ends by endHHMM

  for (let m = startTotal; m <= lastStart; m += SLOT_LENGTH_MIN) {
    const hh = String(Math.floor(m / 60)).padStart(2, "0");
    const mm = String(m % 60).padStart(2, "0");
    slots.push(`${hh}:${mm}`);
  }

  return slots;
}

export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const { searchParams } = new URL(req.url);
  const date = searchParams.get("date"); // "YYYY-MM-DD"

  if (!date) {
    return NextResponse.json({ ok: false, error: "Missing date" }, { status: 400 });
  }

  // Parse YYYY-MM-DD as a pure calendar day
  const [year, month, day] = date.split("-").map(Number);
  const baseStartDateUtc = new Date(Date.UTC(year, month - 1, day));

  // Define the LA day bounds in UTC
  const laStartOfDay = new Date(year, month - 1, day, 0, 0, 0, 0);
  const laEndOfDay = new Date(year, month - 1, day, 23, 59, 59, 999);

  const utcStartOfDay = fromZonedTime(laStartOfDay, TZ);
  const utcEndOfDay = fromZonedTime(laEndOfDay, TZ);

  // Fetch all appointments that touch this LA day
  const existing = await db
    .select({
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
      status: appointments.status,
    })
    .from(appointments)
    .where(
      and(
        lt(appointments.startsAt, utcEndOfDay),
        gt(appointments.endsAt, utcStartOfDay),
        eq(appointments.status, "confirmed"),
      ),
    );

  // Helper: check if a [start, end) window overlaps any existing appointment
  function isTaken(start: Date, end: Date) {
    return existing.some((apt) => apt.startsAt < end && start < apt.endsAt);
  }

  // Generate candidate slots for:
  //  - Morning:  09:30–12:45
  //  - Evening:  19:00–22:00
  const candidateTimes: string[] = [
    ...generateSlots("09:30", "22:00")
  ];

  const available: string[] = [];

  for (const hhmm of candidateTimes) {
    const start = laDateAtTimeToUtc(baseStartDateUtc, hhmm);
    const end = new Date(start.getTime() + SLOT_LENGTH_MIN * 60_000);

    if (!isTaken(start, end)) {
      available.push(hhmm);
    }
  }

  return NextResponse.json({ ok: true, times: available });
}
