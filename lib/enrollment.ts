// lib/enrollment.ts
import { db } from "@/db";
import { enrollments, appointments, type Level } from "@/db/schema";
import { addWeeks } from "date-fns";
import { fromZonedTime } from "date-fns-tz";

export type ProgramType = "FULL" | "LETTERS" | "CODE_METHOD";

export type EnrollmentInput = {
  studentId: number;
  startDate: string; // "YYYY-MM-DD"
  classType: Level; // starting level
  preferredTime: string; // "HH:mm" LA
  skipWeeks?: number[];
  forceWeeks?: number[];
  programType: ProgramType;
  isDigital?: boolean;
};

const TZ = "America/Los_Angeles";
const FIRST_SESSION_MINS = 30;

function getRecurringDurationMins(programType: ProgramType): number {
  switch (programType) {
    case "FULL":
      return 15;
    case "LETTERS":
      return 15;
    case "CODE_METHOD":
      return 15;
    default:
      return 15;
  }
}

/**
 * Given a UTC date (used for Y/M/D) and an "HH:mm" string,
 * return the UTC instant that corresponds to that LA wall time.
 */
function laDateAtTimeToUtc(dayUtc: Date, hhmm: string): Date {
  const year = dayUtc.getUTCFullYear();
  const month = dayUtc.getUTCMonth() + 1; // 1-based for string
  const day = dayUtc.getUTCDate();
  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  // Pass a naive string — fromZonedTime v3 treats it as LA wall-clock time.
  return fromZonedTime(`${year}-${mm}-${dd}T${hhmm}:00`, TZ);
}

function getSessionDurationMins(
  programType: ProgramType,
  isFirstSession: boolean,
): number {
  const recurring = getRecurringDurationMins(programType);

  // All other programs: first session is longer
  return isFirstSession ? FIRST_SESSION_MINS : recurring;
}

/**
 * Creates an enrollment (and, unless digital, its weekly appointments) for an
 * already-existing student. Used both by the new-student intake flow and by
 * re-enrolling a returning student for a second (or later) program.
 */
export async function createEnrollmentForStudent(input: EnrollmentInput) {
  // Program sessions:
  // - FULL             => 14 sessions total
  // - LETTERS          => 4 sessions
  // - CODE_METHOD       => 4 sessions
  let weeksRequested: number;
  let extraGuidanceWeeks = 0;

  if (input.programType === "FULL") {
    weeksRequested = 14;
  } else if (input.programType === "LETTERS") {
    weeksRequested = 4;
  } else if (input.programType === "CODE_METHOD") {
    weeksRequested = 4;
  } else {
    weeksRequested = input.classType === "LEVEL1" ? 10 : 4;
  }

  const skip = new Set(input.skipWeeks ?? []);
  const forced = new Set(input.forceWeeks ?? []);

  // Parse startDate as a pure calendar date, anchored at UTC midnight.
  // We'll always convert to LA via laDateAtTimeToUtc when scheduling.
  const [startYear, startMonth, startDay] = input.startDate
    .split("-")
    .map(Number);
  const baseStartDateUtc = new Date(
    Date.UTC(startYear, startMonth - 1, startDay),
  );

  // Extend total calendar span by number of skipped weeks + free guidance weeks
  const totalCalendarWeeks = weeksRequested + skip.size + extraGuidanceWeeks;
  const end = addWeeks(baseStartDateUtc, totalCalendarWeeks);

  const [enr] = await db
    .insert(enrollments)
    .values({
      studentId: input.studentId,
      level: input.classType, // starting level
      programType: input.programType,
      startDate: input.startDate,
      endDate: end.toISOString().slice(0, 10),
      reminderWeek8Sent: false,
      isDigital: input.isDigital ?? false,
    })
    .returning();

  // Digital/recorded enrollments skip scheduling entirely
  if (input.isDigital) {
    return {
      enrollmentId: enr.id,
      weeksRequested,
      weeksCreated: 0,
      skippedWeeks: [] as number[],
      totalCalendarWeeks,
    };
  }

  let created = 0;
  let weekIndex = 0;
  const maxIterations = totalCalendarWeeks + 12; // safety guard
  let firstSession = true;

  while (created < weeksRequested && weekIndex < maxIterations) {
    const displayWeek = weekIndex + 1;

    // Skip weeks chosen in the modal (holidays / conflicts),
    // but the program is extended so total weeksRequested sessions still happen.
    if (skip.has(displayWeek)) {
      weekIndex++;
      continue;
    }

    // Calendar date for this session = startDate + weekIndex weeks
    const weekUtc = addWeeks(baseStartDateUtc, weekIndex);

    const durationForThisSession = getSessionDurationMins(
      input.programType,
      firstSession,
    );

    // Core: schedule at LA wall time (week date + preferredTime)
    const startsAt = laDateAtTimeToUtc(weekUtc, input.preferredTime);
    const endsAt = new Date(
      startsAt.getTime() + durationForThisSession * 60_000,
    );

    // Overlap: existing.start < endsAt AND startsAt < existing.end
    const conflict = await db.query.appointments.findFirst({
      where: (t, { lt, gt, and }) =>
        and(lt(t.startsAt, endsAt), gt(t.endsAt, startsAt)),
    });

    // If no conflict OR user explicitly chose "book anyway" for this week → schedule
    if (!conflict || forced.has(displayWeek)) {
      const sessionNumber = created + 1; // 1-based session index for this program
      await db.insert(appointments).values({
        studentId: input.studentId,
        startsAt,
        endsAt,
        status: "confirmed",
        sessionNumber,
      });
      created++;
      firstSession = false;
    }

    weekIndex++;
  }

  return {
    enrollmentId: enr.id,
    weeksRequested,
    weeksCreated: created,
    skippedWeeks: [...skip],
    totalCalendarWeeks,
  };
}
