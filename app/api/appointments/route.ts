import { NextResponse } from "next/server";
export const runtime = "nodejs";
import { db } from "@/db";
import { appointments, sessions, students } from "@/db/schema";
import { fromZonedTime } from "date-fns-tz";
import { and, eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

const TZ = "America/Los_Angeles";

async function findStudent(studentId: number) {
  const [student] = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.id, studentId));
  return student; // undefined if not found
}

export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchParams } = new URL(req.url);
    const studentId = Number(searchParams.get("studentId"));
    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json({ ok: false, error: "Missing studentId" }, { status: 400 });
    }

    const student = await findStudent(studentId);
    if (!student) {
      return NextResponse.json({ ok: false, error: "Student not found" }, { status: 404 });
    }

    const rows = await db
      .select({
        id: appointments.id,
        startsAt: appointments.startsAt,
        endsAt: appointments.endsAt,
        status: appointments.status,
        sessionNumber: appointments.sessionNumber,
        isExtended: appointments.isExtended,
        extendedIsFree: appointments.extendedIsFree,
        topicOneWord: sessions.topicOneWord,
      })
      .from(appointments)
      .leftJoin(
        sessions,
        and(
          eq(sessions.studentId, appointments.studentId),
          eq(sessions.at, appointments.startsAt),
        ),
      )
      .where(eq(appointments.studentId, studentId))
      .orderBy(appointments.startsAt);
    return NextResponse.json({
      ok: true,
      appointments: rows.map((r) => ({
        ...r,
        startsAt: r.startsAt.toISOString(),
        endsAt: r.endsAt.toISOString(),
      })),
    });
  } catch (err: any) {
    console.error("GET /api/appointments error", err);
    return NextResponse.json(
      { ok: false, error: err?.message ?? "Failed to fetch appointments" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json();
    const {
      studentId,
      date,
      time,
      durationMins = 15,
      isExtended = false,
      extendedIsFree = false,
    } = body ?? {};

    if (!studentId || !date || !time) {
      return NextResponse.json(
        { ok: false, error: "Missing studentId, date, or time" },
        { status: 400 },
      );
    }

    const student = await findStudent(studentId);
    if (!student) {
      return NextResponse.json({ ok: false, error: "Student not found" }, { status: 404 });
    }

    // Pass a naive datetime string — fromZonedTime v3 treats it as wall-clock
    // time in TZ regardless of what timezone the server process is running in.
    const startsAt = fromZonedTime(`${date as string}T${time as string}:00`, TZ);
    const endsAt = new Date(startsAt.getTime() + (durationMins as number) * 60_000);

    const [appt] = await db
      .insert(appointments)
      .values({ studentId, startsAt, endsAt, status: "confirmed", isExtended, extendedIsFree })
      .returning();

    return NextResponse.json({ ok: true, appointment: appt });
  } catch (err: any) {
    console.error("POST /api/appointments error", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to create appointment" },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!id || Number.isNaN(id)) {
      return NextResponse.json({ ok: false, error: "Missing or invalid id" }, { status: 400 });
    }

    const [appt] = await db
      .select({ studentId: appointments.studentId })
      .from(appointments)
      .where(eq(appointments.id, id));
    if (!appt) {
      return NextResponse.json({ ok: false, error: "Appointment not found" }, { status: 404 });
    }
    const student = await findStudent(appt.studentId);
    if (!student) {
      return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
    }

    await db.delete(appointments).where(eq(appointments.id, id));
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error("DELETE /api/appointments error", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to delete appointment" },
      { status: 500 },
    );
  }
}
