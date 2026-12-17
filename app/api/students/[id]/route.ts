// app/api/students/[id]/route.ts
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { students } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

export async function DELETE(request: NextRequest) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;
  const user = auth;

  // Extract the last path segment as the id: /api/students/:id
  const idSegment = request.nextUrl.pathname.split("/").pop();
  const studentId = Number(idSegment);

  if (!idSegment || Number.isNaN(studentId)) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  try {
    const [student] = await db
      .select({ id: students.id })
      .from(students)
      .where(eq(students.id, studentId));

    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    await db.delete(students).where(eq(students.id, studentId));

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Failed to delete student", error);
    return NextResponse.json(
      { error: "Failed to delete student" },
      { status: 500 }
    );
  }
}
