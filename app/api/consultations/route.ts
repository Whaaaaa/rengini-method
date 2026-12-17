// app/api/consultations/route.ts
import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  consultationContacts,
  consultations,
  leads,
} from "@/db/schema";
import { eq } from "drizzle-orm";
import { fromZonedTime } from "date-fns-tz";
import { requireApiUser } from "@/lib/authz";

const LA_TZ = "America/Los_Angeles";

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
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
      leadId,
    } = body as {
      contactName: string;
      role: "PARENT" | "TEACHER" | "PRINCIPAL" | "OTHER";
      phone: string;
      email?: string;
      summary?: string;
      notes?: string;
      occurredAt: string;    // datetime-local (LA wall-clock)
      followUpAt?: string;   // datetime-local (LA wall-clock)
      leadId?: number;
    };

    if (!contactName || !phone || !occurredAt) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    // Find existing contact by phone (simple heuristic)
    const existing = await db
      .select()
      .from(consultationContacts)
      .where(eq(consultationContacts.phone, phone))
      .limit(1);

    let contactId: number;

    if (existing.length > 0) {
      contactId = existing[0].id;
      // Optionally update name/email/role if changed
      await db
        .update(consultationContacts)
        .set({
          fullName: contactName,
          role,
          email: email ?? existing[0].email,
        })
        .where(eq(consultationContacts.id, contactId));
    } else {
      const inserted = await db
        .insert(consultationContacts)
        .values({
          fullName: contactName,
          role,
          phone,
          email,
        })
        .returning({ id: consultationContacts.id });
      contactId = inserted[0].id;
    }

    // 🔑 Interpret these strings as LA local time, then convert to a UTC Date
    const occurredDate = fromZonedTime(occurredAt, LA_TZ);
    const followUpDate = followUpAt
      ? fromZonedTime(followUpAt, LA_TZ)
      : null;

    await db.insert(consultations).values({
      contactId,
      occurredAt: occurredDate,
      summary: summary ?? null,
      notes: notes ?? null,
      followUpAt: followUpDate,
      leadId: leadId ?? null,
    });

    if (leadId) {
      await db
        .update(leads)
        .set({ status: "CONSULTATION_SCHEDULED" })
        .where(eq(leads.id, leadId));
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Error creating consultation", err);
    return NextResponse.json(
      { error: "Failed to create consultation" },
      { status: 500 },
    );
  }
}
