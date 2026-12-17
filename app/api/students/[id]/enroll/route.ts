// app/api/students/[id]/enroll/route.ts
import { db } from "@/db";
import { students, type Level } from "@/db/schema";
import { createEnrollmentForStudent, type ProgramType } from "@/lib/enrollment";
import { eq } from "drizzle-orm";
import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

type EnrollBody = {
  startDate: string; // "YYYY-MM-DD"
  classType: Level; // "LEVEL1" | "LEVEL2" (starting level)
  preferredTime: string; // "HH:mm" LA
  skipWeeks?: number[];
  forceWeeks?: number[];
  programType: ProgramType;
  isDigital?: boolean;
};

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const { id } = await params;
  const studentId = Number(id);
  if (Number.isNaN(studentId)) {
    return NextResponse.json({ ok: false, error: "Invalid student id" }, { status: 400 });
  }

  const [student] = await db
    .select({ id: students.id })
    .from(students)
    .where(eq(students.id, studentId));

  if (!student) {
    return NextResponse.json({ ok: false, error: "Student not found" }, { status: 404 });
  }

  const body = (await req.json()) as EnrollBody;

  const result = await createEnrollmentForStudent({
    studentId,
    startDate: body.startDate,
    classType: body.classType,
    preferredTime: body.preferredTime,
    skipWeeks: body.skipWeeks,
    forceWeeks: body.forceWeeks,
    programType: body.programType,
    isDigital: body.isDigital,
  });

  return NextResponse.json({
    ok: true,
    studentId,
    ...result,
  });
}
