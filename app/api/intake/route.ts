// app/api/intake/route.ts
import { db } from "@/db";
import { parents, students, studentParents, type Level } from "@/db/schema";
import { createEnrollmentForStudent, type ProgramType } from "@/lib/enrollment";
import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

type IntakeBody = {
  parent1: {
    fullName: string;
    email: string;
    phone?: string;
    relation?: "MOTHER" | "FATHER" | "GUARDIAN" | "OTHER";
  };
  parent2?: {
    fullName: string;
    email: string;
    phone?: string;
    relation?: "MOTHER" | "FATHER" | "GUARDIAN" | "OTHER";
  };
  student: { fullName: string };
  leadId?: number;
  startDate: string; // "YYYY-MM-DD" — first session date in LA
  classType: Level; // "LEVEL1" | "LEVEL2" (starting level)
  preferredWeekday: number; // 0..6 (still in payload, not used here)
  preferredTime: string; // "HH:mm" LA
  durationMins?: number; // legacy — ignored by server now
  skipWeeks?: number[]; // from modal when conflict with holidays / appts
  forceWeeks?: number[]; // NEW: weeks to book even if they conflict
  programType: ProgramType; // "FULL" | "LETTERS" | "CODE_METHOD"
  isDigital?: boolean; // recorded/digital delivery — no scheduling
};

async function upsertParent(p: IntakeBody["parent1"], leadId?: number) {
  const existing = await db.query.parents.findFirst({
    where: (t, { eq }) => eq(t.email, p.email),
  });
  if (existing) return existing.id;

  const [created] = await db
    .insert(parents)
    .values({
      fullName: p.fullName,
      email: p.email,
      phone: p.phone || null,
      leadId: leadId ?? null,
    })
    .returning();

  return created.id;
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const body = (await req.json()) as IntakeBody;

  // 1) parents
  const p1id = await upsertParent(
    { ...body.parent1, relation: body.parent1.relation || "GUARDIAN" },
    body.leadId,
  );

  const p2id = body.parent2?.email
    ? await upsertParent({
        ...body.parent2,
        relation: body.parent2.relation || "GUARDIAN",
      })
    : null;

  // 2) student
  const [stu] = await db
    .insert(students)
    .values({
      parentId: p1id,
      fullName: body.student.fullName,
    })
    .returning();

  // 3) links
  await db.insert(studentParents).values({
    studentId: stu.id,
    parentId: p1id,
    relation: (body.parent1.relation as any) || "GUARDIAN",
  });

  if (p2id) {
    await db.insert(studentParents).values({
      studentId: stu.id,
      parentId: p2id,
      relation: (body.parent2?.relation as any) || "GUARDIAN",
    });
  }

  // 4) enrollment + scheduling
  const result = await createEnrollmentForStudent({
    studentId: stu.id,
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
    studentId: stu.id,
    ...result,
  });
}
