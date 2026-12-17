// app/api/programs/route.ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { programs } from "@/db/schema";
import { asc, eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

type ProgramType = "FULL" | "LETTERS" | "CODE_METHOD";

type UpdateProgramBody = {
  id: number;
  displayName?: string;
  basePriceCents?: number;
  discountCents?: number;
  isActive?: boolean;
};

export async function GET() {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const rows = await db
      .select()
      .from(programs)
      .orderBy(asc(programs.programType));

    return NextResponse.json({ ok: true, programs: rows });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to load programs" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = (await req.json()) as UpdateProgramBody;

    if (!body?.id) {
      return NextResponse.json(
        { ok: false, error: "id is required" },
        { status: 400 },
      );
    }

    const patch: any = { updatedAt: new Date() };

    if (typeof body.displayName === "string") patch.displayName = body.displayName;
    if (typeof body.basePriceCents === "number") patch.basePriceCents = body.basePriceCents;
    if (typeof body.discountCents === "number") patch.discountCents = body.discountCents;
    if (typeof body.isActive === "boolean") patch.isActive = body.isActive;

    const [updated] = await db
      .update(programs)
      .set(patch)
      .where(eq(programs.id, body.id))
      .returning();

    if (!updated) {
      return NextResponse.json(
        { ok: false, error: "Program not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ ok: true, program: updated });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to save program" },
      { status: 500 },
    );
  }
}