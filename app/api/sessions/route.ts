// app/api/sessions/route.ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { appointments, sessions, students } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

type LogSessionBody = {
  appointmentId: number;
  topicOneWord: string;
  notes?: string;
};

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = (await req.json()) as LogSessionBody;
    const { appointmentId, topicOneWord, notes } = body;

    if (!appointmentId || !topicOneWord) {
      return NextResponse.json(
        { ok: false, error: "appointmentId and topicOneWord are required" },
        { status: 400 },
      );
    }

    // 1) Find the appointment
    const appt = await db.query.appointments.findFirst({
      where: (t, { eq }) => eq(t.id, appointmentId),
    });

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

    if (appt.status === "canceled") {
      return NextResponse.json(
        { ok: false, error: "Cannot mark a canceled appointment as completed" },
        { status: 400 },
      );
    }

    // 2) Check for existing session for this student+time
    const existing = await db.query.sessions.findFirst({
      where: (t, { eq, and }) =>
        and(eq(t.studentId, appt.studentId), eq(t.at, appt.startsAt)),
    });

    // 3a) If exists → UPDATE topic + notes
    if (existing) {
      const [updated] = await db
        .update(sessions)
        .set({
          topicOneWord,
          notes: notes ?? null,
        })
        .where(
          and(
            eq(sessions.id, existing.id),
            eq(sessions.studentId, appt.studentId),
          ),
        )
        .returning();

      return NextResponse.json({
        ok: true,
        sessionId: updated.id,
        updated: true,
      });
    }

    // 3b) If not exists → INSERT new session
    const [created] = await db
      .insert(sessions)
      .values({
        studentId: appt.studentId,
        at: appt.startsAt,
        topicOneWord,
        notes: notes ?? null,
      })
      .returning();

    return NextResponse.json({
      ok: true,
      sessionId: created.id,
      created: true,
    });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to log session" },
      { status: 500 },
    );
  }
}
