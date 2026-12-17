// app/calendar/page.tsx
import { db } from "@/db";
import TopNav from "../parts/TopNav";
import { appointments, students, sessions } from "@/db/schema";
import { and, eq, gte, lte } from "drizzle-orm";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";
import { getHolidayIntervalsLA, overlaps } from "@/lib/holidays";
import CalendarNav from "../parts/CalendarNav";
import CalendarGridClient from "../parts/CalendarGridClient";
import { consultations, consultationContacts } from "@/db/schema";
import type { CalendarConsultation } from "../parts/CalendarGridClient";
import { requirePageUser } from "@/lib/authz";

const TZ = "America/Los_Angeles";
const DAY_MS = 86_400_000;
const BASE_PATH = "/admin/calendar";

export type CalendarAppt = {
  id: number;
  studentId: number | null;
  startsAt: string;
  endsAt: string;
  studentName: string | null;
  status: string;
  onHoliday: boolean;
  completed: boolean;
  topicOneWord: string | null;
  notes: string | null;
  sessionNumber?: number;
  isExtended?: boolean;
  extendedIsFree?: boolean;
};

type ViewMode = "month" | "week" | "day" | "list";

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requirePageUser();
  const sp = await searchParams;
  const monthParam = typeof sp.month === "string" ? sp.month : undefined;
  const dateParam =
    typeof sp.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : undefined;
  const view: ViewMode =
    sp.view === "week" || sp.view === "day" || sp.view === "list" ? sp.view : "month";

  const nowUtc = new Date();

  // Get current LA date unambiguously via formatInTimeZone
  const nowLaDateStr = formatInTimeZone(nowUtc, TZ, "yyyy-MM-dd");

  // Determine view year/month from param or current LA date (drives month/list, and is the
  // fallback anchor when switching into week/day from month view)
  let viewYear: number, viewMonth: number;
  if (monthParam && /^\d{4}-\d{2}$/.test(monthParam)) {
    [viewYear, viewMonth] = monthParam.split("-").map(Number);
  } else {
    const parts = nowLaDateStr.split("-").map(Number);
    viewYear = parts[0];
    viewMonth = parts[1];
  }

  // Pure Date.UTC arithmetic — no timezone ambiguity anywhere
  const firstOfMonth = new Date(Date.UTC(viewYear, viewMonth - 1, 1));
  const lastOfMonth = new Date(Date.UTC(viewYear, viewMonth, 0));
  const currentMonthParam = firstOfMonth.toISOString().slice(0, 7);
  const prevMonthParam = new Date(Date.UTC(viewYear, viewMonth - 2, 1)).toISOString().slice(0, 7);
  const nextMonthParam = new Date(Date.UTC(viewYear, viewMonth, 1)).toISOString().slice(0, 7);

  let gridStart: Date;
  let gridEnd: Date;
  let days: string[];
  let label: string;
  let prevHref: string;
  let nextHref: string;

  if (view === "day") {
    const anchorDateStr = dateParam ?? nowLaDateStr;
    const anchorUtc = new Date(`${anchorDateStr}T00:00:00Z`);
    gridStart = anchorUtc;
    gridEnd = anchorUtc;
    days = [anchorDateStr];
    label = anchorUtc.toLocaleDateString("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });
    const prevDayStr = new Date(anchorUtc.getTime() - DAY_MS).toISOString().slice(0, 10);
    const nextDayStr = new Date(anchorUtc.getTime() + DAY_MS).toISOString().slice(0, 10);
    prevHref = `${BASE_PATH}?view=day&date=${prevDayStr}`;
    nextHref = `${BASE_PATH}?view=day&date=${nextDayStr}`;
  } else if (view === "week") {
    const anchorDateStr = dateParam ?? nowLaDateStr;
    const anchorUtc = new Date(`${anchorDateStr}T00:00:00Z`);
    const anchorDOW = anchorUtc.getUTCDay();
    const weekStart = new Date(anchorUtc.getTime() - anchorDOW * DAY_MS);
    const weekEnd = new Date(weekStart.getTime() + 6 * DAY_MS);
    gridStart = weekStart;
    gridEnd = weekEnd;
    days = [];
    for (let t = weekStart.getTime(); t <= weekEnd.getTime(); t += DAY_MS) {
      days.push(new Date(t).toISOString().slice(0, 10));
    }
    const startLabel = weekStart.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
    const endLabel = weekEnd.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
    label = `${startLabel} – ${endLabel}`;
    const prevWeekStr = new Date(weekStart.getTime() - 7 * DAY_MS).toISOString().slice(0, 10);
    const nextWeekStr = new Date(weekStart.getTime() + 7 * DAY_MS).toISOString().slice(0, 10);
    prevHref = `${BASE_PATH}?view=week&date=${prevWeekStr}`;
    nextHref = `${BASE_PATH}?view=week&date=${nextWeekStr}`;
  } else {
    // month or list: padded Sun–Sat month grid
    const firstDOW = firstOfMonth.getUTCDay();
    const lastDOW = lastOfMonth.getUTCDay();
    gridStart = new Date(firstOfMonth.getTime() - firstDOW * DAY_MS);
    gridEnd = new Date(lastOfMonth.getTime() + (6 - lastDOW) * DAY_MS);
    days = [];
    for (let t = gridStart.getTime(); t <= gridEnd.getTime(); t += DAY_MS) {
      days.push(new Date(t).toISOString().slice(0, 10));
    }
    label = firstOfMonth.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
    prevHref = `${BASE_PATH}?view=${view}&month=${prevMonthParam}`;
    nextHref = `${BASE_PATH}?view=${view}&month=${nextMonthParam}`;
  }

  // DB query bounds: start of grid day in LA → UTC, end of last grid day in LA → UTC
  const gridStartDateStr = gridStart.toISOString().slice(0, 10);
  const gridEndDateStr = gridEnd.toISOString().slice(0, 10);
  const gridStartUtc = fromZonedTime(`${gridStartDateStr}T00:00:00`, TZ);
  const gridEndUtc = fromZonedTime(`${gridEndDateStr}T23:59:59`, TZ);

  // Appointments within the visible window
  const rows = await db
    .select({
      id: appointments.id,
      studentId: appointments.studentId,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
      status: appointments.status,
      sessionNumber: appointments.sessionNumber,
      isExtended: appointments.isExtended,
      extendedIsFree: appointments.extendedIsFree,
      studentName: students.fullName,
      sessionTopic: sessions.topicOneWord,
      sessionNotes: sessions.notes,
    })
    .from(appointments)
    .leftJoin(students, eq(students.id, appointments.studentId))
    .leftJoin(
      sessions,
      and(
        eq(sessions.studentId, appointments.studentId),
        eq(sessions.at, appointments.startsAt),
      ),
    )
    .where(
      and(
        gte(appointments.startsAt, gridStartUtc),
        lte(appointments.startsAt, gridEndUtc),
      ),
    )
    .orderBy(appointments.startsAt);

  // Holidays covering the window (in LA)
  const holidayIntervals = await getHolidayIntervalsLA(gridStart, gridEnd);

  const appts: CalendarAppt[] = rows.map((r) => {
    const onHoliday = holidayIntervals.some((iv) =>
      overlaps(r.startsAt, r.endsAt, iv.start, iv.end),
    );
    const completed = !!(r.sessionTopic || r.sessionNotes);

    return {
      id: r.id,
      studentId: r.studentId,
      startsAt: r.startsAt.toISOString(),
      endsAt: r.endsAt.toISOString(),
      studentName: r.studentName,
      status: r.status,
      onHoliday,
      completed,
      topicOneWord: r.sessionTopic,
      notes: r.sessionNotes,
      sessionNumber: r.sessionNumber ?? undefined,
      isExtended: r.isExtended,
      extendedIsFree: r.extendedIsFree,
    };
  });

  const consultRows =
    await db
          .select({
            id: consultations.id,
            occurredAt: consultations.occurredAt,
            contactName: consultationContacts.fullName,
            role: consultationContacts.role,
            phone: consultationContacts.phone,
            summary: consultations.summary,
            notes: consultations.notes,
            followUpAt: consultations.followUpAt,
          })
          .from(consultations)
          .leftJoin(
            consultationContacts,
            eq(consultationContacts.id, consultations.contactId),
          )
          .where(
            and(
              gte(consultations.occurredAt, gridStartUtc),
              lte(consultations.occurredAt, gridEndUtc),
            ),
          )
          .orderBy(consultations.occurredAt);

  const consultationEvents: CalendarConsultation[] = consultRows.map((c) => ({
    id: c.id,
    occurredAt: c.occurredAt.toISOString(),
    contactName: c.contactName ?? "Unknown contact",
    role: (c.role ?? "PARENT") as CalendarConsultation["role"],
    phone: c.phone ?? null,
    summary: c.summary ?? null,
    notes: c.notes ?? null,
    followUpAt: c.followUpAt ? c.followUpAt.toISOString() : null,
  }));

  // Day-level holidays to show banners in cells (LA date strings)
  const holidayDayBanners = holidayIntervals.map((iv) => ({
    start: formatInTimeZone(iv.start, TZ, "yyyy-MM-dd"),
    end: formatInTimeZone(iv.end, TZ, "yyyy-MM-dd"),
    title: iv.title,
  }));

  // Anchor date used when switching view modes, so the new view lands on roughly
  // what the user was already looking at.
  const switchAnchorDateStr = view === "week" || view === "day" ? (dateParam ?? nowLaDateStr) : `${currentMonthParam}-01`;
  const monthViewHref = `${BASE_PATH}?view=month&month=${switchAnchorDateStr.slice(0, 7)}`;
  const listViewHref = `${BASE_PATH}?view=list&month=${switchAnchorDateStr.slice(0, 7)}`;
  const weekViewHref = `${BASE_PATH}?view=week&date=${switchAnchorDateStr}`;
  const dayViewHref = `${BASE_PATH}?view=day&date=${switchAnchorDateStr}`;
  const todayHref =
    view === "week" || view === "day"
      ? `${BASE_PATH}?view=${view}&date=${nowLaDateStr}`
      : `${BASE_PATH}?view=${view}&month=${nowLaDateStr.slice(0, 7)}`;

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <TopNav />

      <div className="mx-auto w-[80%]">
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[color:var(--text)]">
              Calendar
            </h1>
            <p className="mt-1 text-sm text-[color:var(--muted)]">
              Hebrew reading sessions, consultations, and follow-ups. Times shown in{" "}
              <span className="font-mono text-[color:var(--text)]">{TZ}</span>.
              {" "}Jewish holidays are treated as busy.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-xs text-[color:var(--muted)] sm:block">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-[color:var(--accent)]" />
                <span>Lesson</span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-[color:var(--warn)]" />
                <span>Holiday</span>
              </div>
            </div>

            <CalendarNav
              view={view}
              label={label}
              prevHref={prevHref}
              nextHref={nextHref}
              todayHref={todayHref}
              monthViewHref={monthViewHref}
              weekViewHref={weekViewHref}
              dayViewHref={dayViewHref}
              listViewHref={listViewHref}
            />
          </div>
        </header>

        <section className="card-surface rounded-2xl p-4 shadow-sm">
          <div className="overflow-hidden rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)]">
            <CalendarGridClient
              days={days}
              monthLabel={label}
              appointments={appts}
              holidayDayBanners={holidayDayBanners}
              timeZone={TZ}
              consultations={consultationEvents}
              viewMode={view}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
