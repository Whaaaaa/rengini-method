// app/api/appointments/reschedule/route.ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { appointments, students } from "@/db/schema";
import { and, eq, gte } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

type RescheduleBody = {
  appointmentId: number;
  mode: "single" | "series";
  /**
   * UTC ISO string that already represents the *LA wall time*
   * chosen in the client (via laStringToUtcDate).
   */
  newStartISO: string;
};

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = (await req.json()) as RescheduleBody;
    const { appointmentId, mode, newStartISO } = body;

    if (!appointmentId || !mode || !newStartISO) {
      return NextResponse.json(
        { ok: false, error: "Missing appointmentId, mode or newStartISO" },
        { status: 400 },
      );
    }

    // 1) Load the base appointment
    const [appt] = await db
      .select()
      .from(appointments)
      .where(eq(appointments.id, appointmentId))
      .limit(1);

    if (!appt) {
      return NextResponse.json(
        { ok: false, error: "Appointment not found" },
        { status: 404 },
      );
    }

    const [student] = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, appt.studentId));
    if (!student) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    // timestamptz columns → JS Date (UTC instant)
    const oldStart = appt.startsAt as Date;
    const oldEnd = appt.endsAt as Date;

    const newStart = new Date(newStartISO); // already UTC
    if (isNaN(newStart.getTime())) {
      return NextResponse.json(
        { ok: false, error: "Invalid newStartISO" },
        { status: 400 },
      );
    }

    const durationMs = oldEnd.getTime() - oldStart.getTime();
    const newEnd = new Date(newStart.getTime() + durationMs);

    // 2) Reschedule this session only
    if (mode === "single") {
      await db
        .update(appointments)
        .set({
          startsAt: newStart,
          endsAt: newEnd,
        })
        .where(eq(appointments.id, appointmentId));

      return NextResponse.json({
        ok: true,
        mode,
        updated: 1,
      });
    }

    // 3) Modify this and all subsequent sessions in the student's series
    if (mode === "series") {
      // How much did we move THIS session in UTC?
      const deltaMs = newStart.getTime() - oldStart.getTime();

      // All future appts in the "series" = same student, starting at or after oldStart
      const future = await db
        .select()
        .from(appointments)
        .where(
          and(
            eq(appointments.studentId, appt.studentId),
            gte(appointments.startsAt, oldStart),
          ),
        );

      for (const f of future) {
        const fs = f.startsAt as Date;
        const fe = f.endsAt as Date;

        const ns = new Date(fs.getTime() + deltaMs);
        const ne = new Date(fe.getTime() + deltaMs);

        await db
          .update(appointments)
          .set({
            startsAt: ns,
            endsAt: ne,
          })
          .where(eq(appointments.id, f.id));
      }

      return NextResponse.json({
        ok: true,
        mode,
        updated: future.length,
      });
    }

    return NextResponse.json(
      { ok: false, error: "Invalid mode" },
      { status: 400 },
    );
  } catch (err) {
    console.error("Reschedule API error", err);
    return NextResponse.json(
      { ok: false, error: "Server error" },
      { status: 500 },
    );
  }
}
