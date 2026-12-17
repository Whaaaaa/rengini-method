import { NextResponse } from "next/server";
import { db } from "@/db";
import { parents, students } from "@/db/schema";
import { requireApiUser } from "@/lib/authz";

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const { parentName, parentEmail, parentPhone, studentName } = await req.json();

  // upsert parent by email
  const existing = await db.query.parents.findFirst({
    where: (p, { eq }) => eq(p.email, parentEmail),
  });

  const parentId =
    existing?.id ??
    (await db
      .insert(parents)
      .values({ fullName: parentName, email: parentEmail, phone: parentPhone || null })
      .returning({ id: parents.id })
    )[0].id;

  const [stu] = await db
    .insert(students)
    .values({ parentId, fullName: studentName })
    .returning();

  return Response.json({ ok: true, studentId: stu.id, parentId });
}
