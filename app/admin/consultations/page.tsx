import { db } from "@/db";
import { consultations, consultationContacts, leads } from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import TopNav from "../parts/TopNav";
import ConsultationsDirectory, { type ConsultationRow } from "./ConsultationsDirectory";
import { requirePageUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

export default async function ConsultationsPage() {
  await requirePageUser();
  const rows = await db
    .select({
      id: consultations.id,
      contactId: consultations.contactId,
      contactName: consultationContacts.fullName,
      role: consultationContacts.role,
      phone: consultationContacts.phone,
      email: consultationContacts.email,
      occurredAt: consultations.occurredAt,
      summary: consultations.summary,
      notes: consultations.notes,
      followUpAt: consultations.followUpAt,
      followUpCompleted: consultations.followUpCompleted,
      leadId: consultations.leadId,
      leadName: leads.name,
    })
    .from(consultations)
    .leftJoin(consultationContacts, eq(consultationContacts.id, consultations.contactId))
    .leftJoin(leads, eq(leads.id, consultations.leadId))
    .orderBy(desc(consultations.occurredAt));

  const allConsultations: ConsultationRow[] = rows.map((r) => ({
    id: r.id,
    contactId: r.contactId,
    contactName: r.contactName ?? "Unknown contact",
    role: (r.role ?? "PARENT") as ConsultationRow["role"],
    phone: r.phone ?? "",
    email: r.email ?? null,
    occurredAt: r.occurredAt.toISOString(),
    summary: r.summary ?? null,
    notes: r.notes ?? null,
    followUpAt: r.followUpAt ? r.followUpAt.toISOString() : null,
    followUpCompleted: r.followUpCompleted,
    leadId: r.leadId,
    leadName: r.leadName ?? null,
  }));

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <TopNav />

      <div className="mx-auto max-w-5xl">
        <div className="mb-6">
          <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
            Consultations
          </h1>
          <p className="mt-1 text-sm font-medium" style={{ color: "var(--muted)" }}>
            {allConsultations.length} consultation{allConsultations.length !== 1 ? "s" : ""} logged
          </p>
        </div>

        <ConsultationsDirectory consultations={allConsultations} />
      </div>
    </div>
  );
}
