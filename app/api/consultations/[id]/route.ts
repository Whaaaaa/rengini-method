// app/api/consultations/[id]/route.ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import { consultationContacts, consultations } from "@/db/schema";
import { eq } from "drizzle-orm";
import { fromZonedTime } from "date-fns-tz";
import { requireApiUser } from "@/lib/authz";

const LA_TZ = "America/Los_Angeles";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await params;
    const consultationId = parseInt(id, 10);
    if (isNaN(consultationId)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const rows = await db
      .select({
        id: consultations.id,
        contactName: consultationContacts.fullName,
        role: consultationContacts.role,
        phone: consultationContacts.phone,
        email: consultationContacts.email,
        summary: consultations.summary,
        notes: consultations.notes,
        occurredAt: consultations.occurredAt,
        followUpAt: consultations.followUpAt,
        leadId: consultations.leadId,
      })
      .from(consultations)
      .leftJoin(
        consultationContacts,
        eq(consultationContacts.id, consultations.contactId),
      )
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (rows.length === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const c = rows[0];
    return NextResponse.json({
      ok: true,
      consultation: {
        id: c.id,
        contactName: c.contactName ?? "",
        role: c.role ?? "PARENT",
        phone: c.phone ?? "",
        email: c.email ?? "",
        summary: c.summary ?? "",
        notes: c.notes ?? "",
        occurredAt: c.occurredAt.toISOString(),
        followUpAt: c.followUpAt ? c.followUpAt.toISOString() : null,
        leadId: c.leadId,
      },
    });
  } catch (err) {
    console.error("Error fetching consultation", err);
    return NextResponse.json(
      { error: "Failed to fetch consultation" },
      { status: 500 },
    );
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await params;
    const consultationId = parseInt(id, 10);
    if (isNaN(consultationId)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const body = await req.json();
    const {
      contactName,
      role,
      phone,
      email,
      summary,
      notes,
      occurredAt,
      followUpAt,
    } = body as {
      contactName: string;
      role: "PARENT" | "TEACHER" | "PRINCIPAL" | "OTHER";
      phone: string;
      email?: string;
      summary?: string;
      notes?: string;
      occurredAt: string;  // datetime-local (LA wall-clock)
      followUpAt?: string; // datetime-local (LA wall-clock)
    };

    if (!contactName || !phone || !occurredAt) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    const existing = await db
      .select({ contactId: consultations.contactId })
      .from(consultations)
      .where(eq(consultations.id, consultationId))
      .limit(1);

    if (existing.length === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    await db
      .update(consultationContacts)
      .set({
        fullName: contactName,
        role,
        phone,
        email: email ?? null,
      })
      .where(eq(consultationContacts.id, existing[0].contactId));

    const occurredDate = fromZonedTime(occurredAt, LA_TZ);
    const followUpDate = followUpAt ? fromZonedTime(followUpAt, LA_TZ) : null;

    await db
      .update(consultations)
      .set({
        summary: summary ?? null,
        notes: notes ?? null,
        occurredAt: occurredDate,
        followUpAt: followUpDate,
        updatedAt: new Date(),
      })
      .where(eq(consultations.id, consultationId));

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error updating consultation", err);
    return NextResponse.json(
      { error: "Failed to update consultation" },
      { status: 500 },
    );
  }
}
