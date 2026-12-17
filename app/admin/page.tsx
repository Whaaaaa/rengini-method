// app/page.tsx
import { db } from "@/db";
import { appointments, students, enrollments, sessions } from "@/db/schema";
import { and, eq, gte, lte, inArray, isNull } from "drizzle-orm";
import { addDays, addWeeks, startOfWeek, endOfWeek, format } from "date-fns";
import ProgramSummarySection, { ProgramSummaryItem } from "./parts/ProgramSummarySection";
import { getHolidayIntervalsLA, overlaps } from "@/lib/holidays";
import TopNav from "./parts/TopNav";
import DashboardScheduleClient from "./parts/DashboardScheduleClient";
import Link from "next/link";
import { NewConsultationLauncher } from "./parts/NewConsultationLauncher";
import { requirePageUser } from "@/lib/authz";

const PROGRAM_SETTINGS_HREF = "/admin/settings/pricing";

type ApptRow = {
  id: number;
  startsAt: Date;
  endsAt: Date;
  studentName: string | null;
  status: string;
  sessionTopic: string | null;
  sessionNotes: string | null;
};

type DashboardAppt = {
  id: number;
  startsAt: string; // ISO
  endsAt: string; // ISO
  studentName: string | null;
  status: string;
  isHoliday: boolean;
  completed: boolean;
  topicOneWord: string | null;
  notes: string | null;
};

type ProgramType = "FULL" | "LETTERS" | "CODE_METHOD";

const tz = "America/Los_Angeles";

function normalizeProgramType(raw?: string | null): string {
  if (!raw) return "Unknown program";
  if (raw === "FULL") return "Full Program";
  if (raw === "LETTERS") return "Just Letters";

  // Any other underscore names, e.g. CODE_METHOD → "Code Method"
  return raw
    .toLowerCase()
    .split(/[_\s]+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function groupByDay(appts: ApptRow[]) {
  return appts.reduce<Record<string, ApptRow[]>>((acc, a) => {
    const key = format(a.startsAt, "yyyy-MM-dd");
    (acc[key] ||= []).push(a);
    return acc;
  }, {});
}

function fmt(dt: Date) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: tz,
  }).format(dt);
}

export default async function Home() {
  const user = await requirePageUser();
  const now = new Date();

  // 📅 Schedule window: this week + next 4 weeks (5 weeks total)
  const scheduleStart = startOfWeek(now, { weekStartsOn: 0 }); // Sunday-start week
  const scheduleLastWeekStart = addWeeks(scheduleStart, 4);
  const scheduleEnd = endOfWeek(scheduleLastWeekStart, { weekStartsOn: 0 });

  // ⚠️ Alerts window: next 14 days
  const alertsEnd = addDays(now, 14);
  // 🕒 Recently completed window: previous 14 days
  const twoWeeksAgo = addDays(now, -14);

  const todayStr = now.toISOString().slice(0, 10);
  const in14Str = alertsEnd.toISOString().slice(0, 10);
  const twoWeeksAgoStr = twoWeeksAgo.toISOString().slice(0, 10);

  // Appointments for dashboard window
  const rows: ApptRow[] = await db
    .select({
      id: appointments.id,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
      status: appointments.status,
      studentName: students.fullName,
      sessionTopic: sessions.topicOneWord,
      sessionNotes: sessions.notes,
    })
    .from(appointments)
    .leftJoin(students, eq(students.id, appointments.studentId))
    // match a session that logs this specific appointment
    .leftJoin(
      sessions,
      and(eq(sessions.studentId, appointments.studentId), eq(sessions.at, appointments.startsAt)),
    )
    .where(
      and(gte(appointments.startsAt, scheduleStart), lte(appointments.startsAt, scheduleEnd)),
    )
    .orderBy(appointments.startsAt);

  // Holidays (LA)
  const holidayIntervals = await getHolidayIntervalsLA(scheduleStart, scheduleEnd);
  const scheduleAppts: DashboardAppt[] = rows.map((a) => {
    const isHoliday = holidayIntervals.some((iv) =>
      overlaps(a.startsAt, a.endsAt, iv.start, iv.end),
    );
    const completed = !!(a.sessionTopic || a.sessionNotes);

    return {
      id: a.id,
      startsAt: a.startsAt.toISOString(),
      endsAt: a.endsAt.toISOString(),
      status: a.status,
      studentName: a.studentName,
      isHoliday,
      completed,
      topicOneWord: a.sessionTopic,
      notes: a.sessionNotes,
    };
  });

  // 🔔 Alerts: enrollments ending within next 14 days (enrollment or level ending)
  const alerts = await db
    .select({
      studentId: enrollments.studentId,
      studentName: students.fullName,
      level: enrollments.level,
      programType: enrollments.programType,
      endDate: enrollments.endDate, // DATE string in DB
    })
    .from(enrollments)
    .leftJoin(students, eq(students.id, enrollments.studentId))
    .where(and(gte(enrollments.endDate, todayStr), lte(enrollments.endDate, in14Str)))
    .orderBy(enrollments.endDate);

  // Used to know "last" endDate per student for active programs
  const programRows = await db
    .select({
      enrollmentId: enrollments.id,
      studentId: enrollments.studentId,
      studentName: students.fullName,
      programType: enrollments.programType,
      level: enrollments.level,
      startDate: enrollments.startDate,
      endDate: enrollments.endDate,
    })
    .from(enrollments)
    .leftJoin(students, eq(students.id, enrollments.studentId))
    // Only show programs that haven't ended yet
    .where(and(gte(enrollments.endDate, todayStr)))
    .orderBy(enrollments.startDate);

  let programSummary: ProgramSummaryItem[] = [];

  // map of latest endDate per student for active programs
  const latestActiveEndByStudent: Record<number, string> = {};

  if (programRows.length > 0) {
    // 1️⃣ Merge enrollments into a single "program" per student
    // programRows is already ordered by startDate ascending.
    const mergedByStudent = new Map<
      number,
      {
        enrollmentId: number;
        studentId: number;
        studentName: string | null;
        programType: ProgramType;
        level: string;
        startDate: string;
        endDate: string;
      }
    >();

    for (const row of programRows) {
      const existing = mergedByStudent.get(row.studentId);

      if (!existing) {
        // First enrollment for this student
        mergedByStudent.set(row.studentId, { ...row } as any);
        latestActiveEndByStudent[row.studentId] = row.endDate;
        continue;
      }

      // Earliest start date across all enrollments
      if (row.startDate < existing.startDate) {
        existing.startDate = row.startDate;
      }

      // Latest end date across all enrollments
      if (row.endDate > existing.endDate) {
        existing.endDate = row.endDate;
        existing.enrollmentId = row.enrollmentId;
      }

      // track latest active end date
      if (!latestActiveEndByStudent[row.studentId] || row.endDate > latestActiveEndByStudent[row.studentId]) {
        latestActiveEndByStudent[row.studentId] = row.endDate;
      }

      // Prefer the "higher" level if present (LEVEL2 wins over LEVEL1)
      if (row.level === "LEVEL2") {
        existing.level = row.level;
      }

      // Latest programType wins if changed
      existing.programType = row.programType as ProgramType;
    }

    const mergedPrograms = Array.from(mergedByStudent.values());

    // 2️⃣ Fetch all sessions for these students
    const studentIds = mergedPrograms.map((p) => p.studentId);

    const sessionRows = await db
      .select({
        studentId: sessions.studentId,
        at: sessions.at,
      })
      .from(sessions)
      .where(inArray(sessions.studentId, studentIds));

    const nowDate = new Date();

    // 3️⃣ Count ALL completed sessions per student (optionally only past ones)
    const completedByStudent: Record<number, number> = {};
    for (const s of sessionRows) {
      const atDate = new Date(s.at);
      if (atDate > nowDate) continue; // ignore future-dated sessions

      completedByStudent[s.studentId] = (completedByStudent[s.studentId] ?? 0) + 1;
    }

    programSummary = mergedPrograms.map((p) => {
      const isFull = p.programType === "FULL";
      const isLetters = p.programType === "LETTERS";

      const totalSessions = isFull ? 14 : isLetters ? 4 : 0;

      const completed = completedByStudent[p.studentId] ?? 0;
      const remaining = Math.max(totalSessions - completed, 0);

      let stage: string;
      if (isFull) {
        if (completed >= totalSessions) {
          stage = "Completed (Levels 1 & 2)";
        } else if (completed >= 10) {
          stage = "Level 2";
        } else {
          stage = "Level 1";
        }
      } else if (isLetters) {
        stage = completed >= totalSessions ? "Completed (Letters)" : "Letters";
      } else {
        stage = "Unknown stage";
      }

      return {
        enrollmentId: p.enrollmentId,
        studentId: p.studentId,
        studentName: p.studentName ?? "Unknown student",
        programType: p.programType,
        level: p.level,
        startDate: p.startDate as string,
        endDate: p.endDate as string,
        totalSessions,
        completed,
        remaining,
        stage,
      };
    });
  }

  // 🧾 Recently completed programs (programs whose *final* enrollment ended in last 2 weeks)
  type CompletedProgram = {
    studentId: number;
    studentName: string;
    programType: ProgramType;
    level: string;
    endDate: string;
  };

  let recentlyCompleted: CompletedProgram[] = [];

  // grab all enrollments ending since 2 weeks ago
  const completionRows = await db
    .select({
      studentId: enrollments.studentId,
      studentName: students.fullName,
      programType: enrollments.programType,
      level: enrollments.level,
      endDate: enrollments.endDate,
    })
    .from(enrollments)
    .leftJoin(students, eq(students.id, enrollments.studentId))
    .where(and(gte(enrollments.endDate, twoWeeksAgoStr)));

  if (completionRows.length > 0) {
    const lastByStudent = new Map<number, CompletedProgram>();

    for (const row of completionRows) {
      const existing = lastByStudent.get(row.studentId);
      if (!existing || row.endDate > existing.endDate) {
        lastByStudent.set(row.studentId, {
          studentId: row.studentId,
          studentName: row.studentName ?? "Unknown student",
          programType: row.programType as ProgramType,
          level: row.level,
          endDate: row.endDate,
        });
      }
    }

    recentlyCompleted = Array.from(lastByStudent.values()).filter((r) => {
      // must be truly finished: final enrollment date is <= today AND >= twoWeeksAgo
      return r.endDate <= todayStr && r.endDate >= twoWeeksAgoStr;
    });
  }

  const groups = groupByDay(rows);

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <TopNav />

      <div className="mx-auto max-w-5xl">
        <NewConsultationLauncher />

        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-[color:var(--text)]">
              Teaching Hebrew, one session at a time.
            </h1>
            <p className="mt-1 text-sm text-[color:var(--muted)]">
              An overview of upcoming lessons, holidays, and students who are close to completing a level or finishing
              their program.
            </p>
          </div>

          {(
            <div className="flex items-center gap-2">
              <Link
                href={PROGRAM_SETTINGS_HREF}
                className="inline-flex items-center rounded-full border border-[color:var(--border)] bg-[color:var(--surface)] px-4 py-2 text-sm font-medium text-[color:var(--primary)] shadow-sm transition hover:bg-[color:var(--brand-gold-soft)]/40"
              >
                Program settings
              </Link>
            </div>
          )}
        </header>

        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          {/* Left column: schedule */}
          <section>
            <h2 className="mb-3 text-lg font-medium text-[color:var(--text)]">
              Schedule (this week + next 4 weeks)
            </h2>
            <p className="mb-4 text-sm text-[color:var(--muted)]">Times shown in {tz}. Holidays shown as “Holiday”.</p>

            {scheduleAppts.length === 0 ? (
              <div className="rounded-lg border border-[color:var(--border)] bg-[color:var(--surface)] p-6 text-[color:var(--muted)] shadow-sm">
                No upcoming sessions. Create a student to auto-schedule weekly appointments.
              </div>
            ) : (
              <DashboardScheduleClient appointments={scheduleAppts} timeZone={tz} />
            )}
          </section>

          {/* Right column: alerts & small panels */}
          <div className="space-y-6">
            {/* Alerts */}
            <section className="card-surface rounded-2xl p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-[color:var(--text)]">Ending soon</h2>
                  <p className="text-xs text-[color:var(--muted)]">
                    Students whose current level or full program is ending in the next two weeks.
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full bg-[color:var(--brand-gold-soft)]/45 px-3 py-1 text-[11px] font-medium text-[color:var(--warn)] ring-1 ring-[color:var(--border)]">
                  ⚠︎ Alerts
                </span>
              </div>

              {alerts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[color:var(--border)] bg-[color:var(--surface)]/60 px-4 py-6 text-center text-sm text-[color:var(--muted)]">
                  All students are comfortably in the middle of their levels.
                </div>
              ) : (
                <div className="divide-y rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)]">
                  {alerts.map((a, i) => {
                    const endDateFormatted = new Intl.DateTimeFormat("en-US", {
                      dateStyle: "medium",
                      timeZone: tz,
                    }).format(new Date(String(a.endDate) + "T00:00:00.000Z"));

                    const latestActiveEnd = latestActiveEndByStudent[a.studentId];
                    const isProgramEnd = latestActiveEnd && latestActiveEnd === a.endDate;

                    const levelLabel =
                      a.level === "LEVEL1" ? "Level 1" : a.level === "LEVEL2" ? "Level 2" : "Level";

                    const programLabel = normalizeProgramType(a.programType);
                    const detailText = isProgramEnd
                      ? `${programLabel} ends on ${endDateFormatted}`
                      : `${levelLabel} ends on ${endDateFormatted}`;

                    return (
                      <div key={i} className="flex items-center justify-between px-4 py-3">
                        <div>
                          <div className="text-sm font-medium text-[color:var(--text)]">{a.studentName}</div>
                          <div className="mt-0.5 text-xs text-[color:var(--muted)]">{detailText}</div>
                        </div>
                        <span className="inline-flex shrink-0 items-center rounded-full bg-[color:var(--brand-gold-soft)]/45 px-2.5 py-1 text-[11px] font-semibold text-[color:var(--warn)] ring-1 ring-[color:var(--border)]">
                          Ending soon
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Recently completed programs */}
            <section className="card-surface rounded-2xl p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-[color:var(--text)]">Recently completed</h2>
                  <p className="text-xs text-[color:var(--muted)]">
                    Students who have fully completed a program in the last two weeks.
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full bg-[color:var(--brand-gold-soft)]/30 px-3 py-1 text-[11px] font-medium text-[color:var(--success)] ring-1 ring-[color:var(--border)]">
                  🎉 Completed
                </span>
              </div>

              {recentlyCompleted.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[color:var(--border)] bg-[color:var(--surface)]/60 px-4 py-6 text-center text-sm text-[color:var(--muted)]">
                  No programs have concluded in the last two weeks.
                </div>
              ) : (
                <div className="divide-y rounded-xl border border-[color:var(--border)] bg-[color:var(--surface)]">
                  {recentlyCompleted.map((p) => {
                    const end = new Intl.DateTimeFormat("en-US", {
                      dateStyle: "medium",
                      timeZone: tz,
                    }).format(new Date(String(p.endDate) + "T00:00:00.000Z"));

                    const label = normalizeProgramType(p.programType);

                    return (
                      <Link
                        key={p.studentId}
                        href={`/admin/students/${p.studentId}`}
                        className="flex items-center justify-between px-4 py-3 text-sm hover:bg-[color:var(--brand-gold-soft)]/30"
                      >
                        <div>
                          <div className="font-medium text-[color:var(--text)]">{p.studentName}</div>
                          <div className="mt-0.5 text-xs text-[color:var(--muted)]">
                            Completed {label} on {end}
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center rounded-full bg-[color:var(--brand-gold-soft)]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[color:var(--success)] ring-1 ring-[color:var(--border)]">
                          View student
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </section>

            <ProgramSummarySection programSummary={programSummary} timeZone={tz} />
          </div>
        </div>
      </div>
    </div>
  );
}