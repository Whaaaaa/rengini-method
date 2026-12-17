import { db } from "@/db";
import { leads } from "@/db/schema";
import { desc } from "drizzle-orm";
import TopNav from "../parts/TopNav";
import LeadsTable from "./LeadsTable";
import { requirePageUser } from "@/lib/authz";
import { leadSourceLabel } from "@/lib/leadSources";

export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  await requirePageUser();
  const allLeads = await db
    .select()
    .from(leads)
    .orderBy(desc(leads.createdAt));

  // Which form / call-to-action each lead came through, most common first.
  const sourceCounts = Object.entries(
    allLeads.reduce<Record<string, number>>((acc, l) => {
      const key = l.leadSource ?? "";
      acc[key] = (acc[key] ?? 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <TopNav />

      <div className="mx-auto max-w-5xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
              Leads
            </h1>
            <p className="mt-1 text-sm font-medium" style={{ color: "var(--muted)" }}>
              {allLeads.length} total submission{allLeads.length !== 1 ? "s" : ""} from the website contact form
            </p>
          </div>
        </div>

        {allLeads.length > 0 && (
          <div
            className="mb-6 rounded-2xl p-4 shadow-sm"
            style={{ background: "#fff", border: "1.5px solid var(--border)" }}
          >
            <p className="mb-3 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
              Leads by source
            </p>
            <div className="flex flex-wrap gap-2">
              {sourceCounts.map(([source, count]) => (
                <span
                  key={source || "unknown"}
                  className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold"
                  style={{ background: "var(--brand-cream)", border: "1px solid var(--border)", color: "var(--brand-navy)" }}
                >
                  {leadSourceLabel(source || null)}
                  <span className="rounded-full px-1.5 font-black" style={{ background: "var(--brand-gold-pale)" }}>
                    {count}
                  </span>
                </span>
              ))}
            </div>
          </div>
        )}

        {allLeads.length === 0 ? (
          <div
            className="rounded-2xl p-12 text-center shadow-sm"
            style={{ background: "#fff", border: "1.5px solid var(--border)" }}
          >
            <div className="text-4xl mb-3">📬</div>
            <p className="font-semibold" style={{ color: "var(--muted)" }}>No leads yet.</p>
          </div>
        ) : (
          <LeadsTable leads={allLeads} />
        )}
      </div>
    </div>
  );
}
