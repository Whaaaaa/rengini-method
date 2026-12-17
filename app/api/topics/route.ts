// app/api/topics/route.ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { programTopics } from "@/db/schema";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

type GetLevel = "LEVEL1" | "LEVEL2" | "ALL";

type UpsertTopicBody =
  | {
      // create
      programType: "FULL" | "LETTERS" | "CODE_METHOD";
      level?: "LEVEL1" | "LEVEL2" | null;
      label: string;
      sortOrder?: number;
      isActive?: boolean;
    }
  | {
      // update
      id: number;
      label?: string;
      sortOrder?: number;
      isActive?: boolean;
    };

export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchParams } = new URL(req.url);
    const programType = searchParams.get("programType") as
      | "FULL"
      | "LETTERS"
      | "CODE_METHOD"
      | null;

    const levelParam = (searchParams.get("level") || "ALL") as GetLevel;

    if (!programType) {
      return NextResponse.json(
        { ok: false, error: "programType is required" },
        { status: 400 },
      );
    }

    const whereLevel =
      levelParam === "ALL"
        ? undefined // no filter
        : or(eq(programTopics.level, levelParam), isNull(programTopics.level));

    const rows = await db
      .select()
      .from(programTopics)
      .where(
        whereLevel
          ? and(eq(programTopics.programType, programType), whereLevel)
          : eq(programTopics.programType, programType),
      )
      .orderBy(asc(programTopics.sortOrder), asc(programTopics.label));

    return NextResponse.json({ ok: true, topics: rows });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to load topics" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = (await req.json()) as UpsertTopicBody;

    // UPDATE path
    if ("id" in body) {
      const patch: any = {
        updatedAt: new Date(),
      };
      if (typeof body.label === "string") patch.label = body.label;
      if (typeof body.sortOrder === "number") patch.sortOrder = body.sortOrder;
      if (typeof body.isActive === "boolean") patch.isActive = body.isActive;

      const [updated] = await db
        .update(programTopics)
        .set(patch)
        .where(eq(programTopics.id, body.id))
        .returning();

      if (!updated) {
        return NextResponse.json(
          { ok: false, error: "Topic not found" },
          { status: 404 },
        );
      }

      return NextResponse.json({ ok: true, topic: updated, updated: true });
    }

    // CREATE path
    const programType = body.programType;
    const label = (body.label || "").trim();

    if (!programType || !label) {
      return NextResponse.json(
        { ok: false, error: "programType and label are required" },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(programTopics)
      .values({
        programType,
        level: body.level ?? null,
        label,
        sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : 0,
        isActive: typeof body.isActive === "boolean" ? body.isActive : true,
        updatedAt: new Date(),
      })
      .returning();

    return NextResponse.json({ ok: true, topic: created, created: true });
  } catch (err: any) {
    console.error(err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to save topic" },
      { status: 500 },
    );
  }
}