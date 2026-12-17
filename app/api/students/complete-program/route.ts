// app/api/students/complete-program/route.ts
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { students } from "@/db/schema";
import { inArray } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";
import { completeStudentProgram } from "@/lib/completion";

export const dynamic = "force-dynamic";

type BulkCompleteBody = {
  studentIds: number[];
};

export async function POST(req: NextRequest) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const body = (await req.json().catch(() => null)) as BulkCompleteBody | null;
  const studentIds = Array.isArray(body?.studentIds)
    ? [...new Set(body.studentIds.map(Number).filter((n) => !Number.isNaN(n)))]
    : [];

  if (studentIds.length === 0) {
    return NextResponse.json({ ok: false, error: "studentIds is required" }, { status: 400 });
  }

  const studentRows = await db
    .select({ id: students.id })
    .from(students)
    .where(inArray(students.id, studentIds));
  const studentById = new Map(studentRows.map((s) => [s.id, s]));

  const results: { studentId: number; ok: boolean; error?: string }[] = [];

  for (const studentId of studentIds) {
    const student = studentById.get(studentId);
    if (!student) {
      results.push({ studentId, ok: false, error: "Student not found" });
      continue;
    }

    const result = await completeStudentProgram(studentId);
    results.push({
      studentId,
      ok: result.ok,
      error: result.ok ? undefined : result.error,
    });
  }

  return NextResponse.json({
    ok: true,
    completed: results.filter((r) => r.ok).length,
    results,
  });
}
