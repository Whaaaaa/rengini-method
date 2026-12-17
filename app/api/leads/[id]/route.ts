import { NextResponse } from "next/server";
import { db } from "@/db";
import { leads, LeadStatus } from "@/db/schema";
import { eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

const VALID_STATUSES: LeadStatus[] = [
  "NEW",
  "LEFT_A_MESSAGE",
  "CONSULTED",
  "CONSULTATION_SCHEDULED",
  "ENROLLED",
  "NOT_INTERESTED",
];

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await params;
    const leadId = parseInt(id, 10);
    if (isNaN(leadId)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    const { status, notes } = (await req.json()) as {
      status?: LeadStatus;
      notes?: string;
    };

    const updates: Partial<{ status: LeadStatus; notes: string | null }> = {};

    if (status !== undefined) {
      if (!VALID_STATUSES.includes(status)) {
        return NextResponse.json({ error: "Invalid status" }, { status: 400 });
      }
      updates.status = status;
    }

    if (notes !== undefined) {
      updates.notes = notes.trim() || null;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    await db.update(leads).set(updates).where(eq(leads.id, leadId));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error updating lead", err);
    return NextResponse.json({ error: "Failed to update lead" }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { id } = await params;
    const leadId = parseInt(id, 10);
    if (isNaN(leadId)) {
      return NextResponse.json({ error: "Invalid id" }, { status: 400 });
    }

    await db.delete(leads).where(eq(leads.id, leadId));
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error deleting lead", err);
    return NextResponse.json({ error: "Failed to delete lead" }, { status: 500 });
  }
}
