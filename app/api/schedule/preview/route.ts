// app/api/schedule/preview/route.ts
import { addWeeks } from "date-fns";
import { getHolidayIntervalsLA, overlaps } from "@/lib/holidays";
import { db } from "@/db";
import { appointments } from "@/db/schema";
import { and, lt, gt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

type PreviewBody = {
  startDate: string;          // "YYYY-MM-DD"
  classType: "LEVEL1" | "LEVEL2";
  preferredWeekday: number;   // 0..6 (Sun..Sat)
  preferredTime: string;      // "HH:mm" LA
  durationMins: number;       // e.g. 30
};

type Conflict = {
  week: number;
  startISO: string;
  endISO: string;
  type: "HOLIDAY" | "APPOINTMENT";
  label: string;
  // kept for backwards-compat with older UI that reads `holiday`
  holiday?: string | null;
};

const TZ = "America/Los_Angeles";

function laLocalToUTC(
  year: number,
  monthIdx: number,
  day: number,
  hour = 0,
  minute = 0,
) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const parts = fmt.formatToParts(
    new Date(Date.UTC(year, monthIdx, day, hour, minute)),
  );
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return new Date(
    Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour"),
      get("minute"),
    ),
  );
}

function nextWeekdayOnOrAfter(base: Date, weekday: number) {
  const d = new Date(base);
  const diff = (weekday - d.getUTCDay() + 7) % 7;
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const body = (await req.json()) as PreviewBody;

  // Same as before: LEVEL1 = 10 weeks, LEVEL2 = 4 weeks
  const weeks = body.classType === "LEVEL1" ? 10 : 4;
  const base = new Date(`${body.startDate}T00:00:00.000Z`);
  const [hStr, mStr] = body.preferredTime.split(":").map(Number);

  // Build all proposed sessions (UTC instants) in advance
  const proposed = Array.from({ length: weeks }, (_, i) => {
    const weekAnchor = addWeeks(base, i);
    const day = nextWeekdayOnOrAfter(weekAnchor, body.preferredWeekday);
    const start = laLocalToUTC(
      day.getUTCFullYear(),
      day.getUTCMonth(),
      day.getUTCDate(),
      hStr,
      mStr,
    );
    const end = new Date(start.getTime() + body.durationMins * 60000);
    return { index: i + 1, start, end };
  });

  // Holiday intervals for the full span (min start .. max end)
  const spanStart = proposed[0].start;
  const spanEnd = proposed[proposed.length - 1].end;
  const holidays = await getHolidayIntervalsLA(spanStart, spanEnd);

  const conflicts: Conflict[] = [];

  for (const p of proposed) {
    // 1) Holiday conflict?
    const hitHoliday = holidays.find((h) =>
      overlaps(p.start, p.end, h.start, h.end),
    );

    // 2) Appointment conflict?
    const apptConflict = await db
      .select({
        startsAt: appointments.startsAt,
        endsAt: appointments.endsAt,
      })
      .from(appointments)
      .where(
        and(
          lt(appointments.startsAt, p.end),
          gt(appointments.endsAt, p.start),
        ),
      )
      .limit(1);

    // Prefer to mark as HOLIDAY if both happen to apply
    if (hitHoliday) {
      conflicts.push({
        week: p.index,
        startISO: p.start.toISOString(),
        endISO: p.end.toISOString(),
        type: "HOLIDAY",
        label: hitHoliday.title ?? "Holiday",
        holiday: hitHoliday.title ?? null,
      });
    } else if (apptConflict.length > 0) {
      conflicts.push({
        week: p.index,
        startISO: p.start.toISOString(),
        endISO: p.end.toISOString(),
        type: "APPOINTMENT",
        label: "Time conflict with another session",
        holiday: null,
      });
    }
  }

  return Response.json({
    ok: true,
    weeks,
    proposed: proposed.map((p) => ({
      week: p.index,
      startISO: p.start.toISOString(),
      endISO: p.end.toISOString(),
    })),
    // extended conflicts structure, but still has `holiday`
    conflicts,
  });
}
