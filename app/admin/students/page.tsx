import { db } from "@/db";
import { students, parents, enrollments } from "@/db/schema";
import { eq } from "drizzle-orm";
import Link from "next/link";
import TopNav from "../parts/TopNav";
import StudentsDirectory, { type StudentSummary } from "./StudentsDirectory";
import { requirePageUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

export default async function StudentsPage() {
  const user = await requirePageUser();
  const today = new Date().toISOString().slice(0, 10);

  const rows = await db
    .select({
      studentId: students.id,
      studentName: students.fullName,
      studentCreatedAt: students.createdAt,
      parentName: parents.fullName,
      parentEmail: parents.email,
      parentPhone: parents.phone,
      enrollmentId: enrollments.id,
      programType: enrollments.programType,
      level: enrollments.level,
      startDate: enrollments.startDate,
      endDate: enrollments.endDate,
    })
    .from(students)
    .leftJoin(parents, eq(students.parentId, parents.id))
    .leftJoin(enrollments, eq(enrollments.studentId, students.id))
    .orderBy(students.fullName);

  const studentsMap = new Map<number, StudentSummary>();

  for (const row of rows) {
    if (!studentsMap.has(row.studentId)) {
      studentsMap.set(row.studentId, {
        studentId: row.studentId,
        studentName: row.studentName,
        studentCreatedAt: (row.studentCreatedAt ?? new Date()).toISOString(),
        parentName: row.parentName ?? "",
        parentEmail: row.parentEmail ?? "",
        parentPhone: row.parentPhone ?? null,
        enrollments: [],
      });
    }

    if (row.enrollmentId && row.programType && row.level && row.startDate && row.endDate) {
      studentsMap.get(row.studentId)!.enrollments.push({
        enrollmentId: row.enrollmentId,
        programType: row.programType,
        level: row.level,
        startDate: row.startDate,
        endDate: row.endDate,
        isActive: row.endDate >= today,
      });
    }
  }

  const allStudents = Array.from(studentsMap.values());

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <TopNav />

      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
              Students
            </h1>
            <p className="mt-1 text-sm font-medium" style={{ color: "var(--muted)" }}>
              {allStudents.length} student{allStudents.length !== 1 ? "s" : ""} total
            </p>
          </div>
          <Link
            href="/admin/students/new"
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
            style={{ background: "var(--brand-navy)" }}
          >
            + Add student
          </Link>
        </div>

        <StudentsDirectory students={allStudents} />
      </div>
    </div>
  );
}
