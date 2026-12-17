import { NextResponse } from "next/server";
import { db } from "@/db";
import { pricingSettings } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

export async function GET() {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const row = await db.query.pricingSettings.findFirst();
  if (row) return NextResponse.json({ ok: true, pricing: row });

  // If no row exists yet, create one with defaults
  const [created] = await db.insert(pricingSettings).values({}).returning();
  return NextResponse.json({ ok: true, pricing: created });
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();

  // Minimal validation (you can tighten later)
  const patch = {
    fullPriceCents: Number(body.fullPriceCents),
    lettersPriceCents: Number(body.lettersPriceCents),
    extendedWeekPriceCents: Number(body.extendedWeekPriceCents),
    inSchoolFeeCents: Number(body.inSchoolFeeCents),
    additionalMonthCents: Number(body.additionalMonthCents),
    codeMethodPriceCents: Number(body.codeMethodPriceCents),
  };

  const existing = await db.query.pricingSettings.findFirst();
  if (!existing) {
    const [created] = await db.insert(pricingSettings).values(patch).returning();
    return NextResponse.json({ ok: true, pricing: created });
  }

  const [updated] = await db
    .update(pricingSettings)
    .set({ ...patch, updatedAt: new Date() })
.where(eq(pricingSettings.id, existing.id))
    .returning();

  return NextResponse.json({ ok: true, pricing: updated });
}
