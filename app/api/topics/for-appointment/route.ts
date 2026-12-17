// app/api/topics/for-appointment/route.ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { appointments, enrollments, programTopics, students } from "@/db/schema";
import { and, asc, eq, gte, lte, or, isNull } from "drizzle-orm";
import { formatInTimeZone } from "date-fns-tz";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

const LA_TZ = "America/Los_Angeles";

export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchParams } = new URL(req.url);
    const appointmentId = Number(searchParams.get("appointmentId"));

    if (!appointmentId) {
      return NextResponse.json(
        { ok: false, error: "appointmentId is required" },
        { status: 400 },
      );
    }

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

    const sessionDateLA = formatInTimeZone(appt.startsAt, LA_TZ, "yyyy-MM-dd");

    const enr = await db.query.enrollments.findFirst({
      where: (t, { and, eq, lte, gte }) =>
        and(
          eq(t.studentId, appt.studentId),
          lte(t.startDate, sessionDateLA),
          gte(t.endDate, sessionDateLA),
        ),
      orderBy: (t, { desc }) => [desc(t.createdAt)],
    });

    if (!enr) {
      return NextResponse.json({
        ok: true,
        topics: [],
        programType: null,
        level: null,
      });
    }

    const rows = await db
      .select({ id: programTopics.id, label: programTopics.label })
      .from(programTopics)
      .where(
        and(
          eq(programTopics.programType, enr.programType),
          eq(programTopics.isActive, true),
          or(eq(programTopics.level, enr.level), isNull(programTopics.level)),
        ),
      )
      .orderBy(asc(programTopics.sortOrder), asc(programTopics.label));

    return NextResponse.json({
      ok: true,
      topics: rows,
      programType: enr.programType,
      level: enr.level,
    });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to load topics" },
      { status: 500 },
    );
  }
}