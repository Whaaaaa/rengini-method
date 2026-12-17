// lib/completion.ts
import { db } from "@/db";
import { appointments, enrollments, sessions } from "@/db/schema";
import { eq, and, gte, inArray } from "drizzle-orm";

export type CompleteProgramResult =
  | { ok: true; appointmentsCanceled: number }
  | { ok: false; error: string };

/**
 * Closes out a student's active enrollment(s) as of today and cancels any
 * remaining appointments that don't already have a session logged, so the
 * student drops off the active list/calendar without leaving orphaned
 * "scheduled" appointments behind.
 */
export async function completeStudentProgram(
  studentId: number,
): Promise<CompleteProgramResult> {
  const today = new Date().toISOString().slice(0, 10);
  // Every "isActive" check in the app is `endDate >= today` (inclusive), so
  // closing an enrollment out effective today would leave it counted as
  // active until tomorrow. Back-date to yesterday so it drops off immediately.
  const closeOutDate = new Date(Date.now() - 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const activeEnrollments = await db
    .select({ id: enrollments.id })
    .from(enrollments)
    .where(and(eq(enrollments.studentId, studentId), gte(enrollments.endDate, today)));

  if (activeEnrollments.length === 0) {
    return { ok: false, error: "This student has no active enrollment to complete" };
  }

  const apptRows = await db
    .select({
      id: appointments.id,
      status: appointments.status,
      loggedSessionId: sessions.id,
    })
    .from(appointments)
    .leftJoin(
      sessions,
      and(
        eq(sessions.studentId, appointments.studentId),
        eq(sessions.at, appointments.startsAt),
      ),
    )
    .where(eq(appointments.studentId, studentId));

  const pendingIds = apptRows
    .filter((a) => a.status !== "canceled" && !a.loggedSessionId)
    .map((a) => a.id);

  if (pendingIds.length > 0) {
    await db
      .update(appointments)
      .set({ status: "canceled" })
      .where(inArray(appointments.id, pendingIds));
  }

  // Close out the active enrollment(s) so the student drops off the active
  // list and appears as completed.
  await db
    .update(enrollments)
    .set({ endDate: closeOutDate })
    .where(and(eq(enrollments.studentId, studentId), gte(enrollments.endDate, today)));

  return { ok: true, appointmentsCanceled: pendingIds.length };
}
