"use client";

import { useMemo, useState } from "react";
import { NewConsultationModal } from "@/app/admin/parts/NewConsultationModal";

const LA_TZ = "America/Los_Angeles";

type ConsultationRole = "PARENT" | "TEACHER" | "PRINCIPAL" | "OTHER";

const ROLE_LABEL: Record<ConsultationRole, string> = {
  PARENT: "Parent",
  TEACHER: "Teacher",
  PRINCIPAL: "Principal",
  OTHER: "Other",
};

export type ConsultationRow = {
  id: number;
  contactId: number;
  contactName: string;
  role: ConsultationRole;
  phone: string;
  email: string | null;
  occurredAt: string;
  summary: string | null;
  notes: string | null;
  followUpAt: string | null;
  followUpCompleted: boolean;
  leadId: number | null;
  leadName: string | null;
};

type RoleFilter = "ALL" | ConsultationRole;

function laDateKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: LA_TZ }).format(new Date(iso));
}

function fmtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: LA_TZ,
  }).format(new Date(iso));
}

function fmtDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: LA_TZ,
  }).format(new Date(iso));
}

export default function ConsultationsDirectory({
  consultations,
}: {
  consultations: ConsultationRow[];
}) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [groupByContact, setGroupByContact] = useState(false);

  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [expandedContacts, setExpandedContacts] = useState<Set<number>>(new Set());
  const [editingId, setEditingId] = useState<number | undefined>();

  function toggleContact(contactId: number) {
    setExpandedContacts((prev) => {
      const next = new Set(prev);
      if (next.has(contactId)) next.delete(contactId);
      else next.add(contactId);
      return next;
    });
  }

  const filtered = useMemo(() => {
    return consultations.filter((c) => {
      if (roleFilter !== "ALL" && c.role !== roleFilter) return false;

      if (dateFrom && laDateKey(c.occurredAt) < dateFrom) return false;
      if (dateTo && laDateKey(c.occurredAt) > dateTo) return false;

      if (query.trim()) {
        const q = query.trim().toLowerCase();
        const haystack = [
          c.contactName,
          c.phone,
          c.email ?? "",
          c.summary ?? "",
          c.notes ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [consultations, query, roleFilter, dateFrom, dateTo]);

  const grouped = useMemo(() => {
    if (!groupByContact) return null;
    const map = new Map<
      number,
      { contactId: number; contactName: string; phone: string; items: ConsultationRow[] }
    >();
    for (const c of filtered) {
      const existing = map.get(c.contactId);
      if (existing) existing.items.push(c);
      else map.set(c.contactId, { contactId: c.contactId, contactName: c.contactName, phone: c.phone, items: [c] });
    }
    return Array.from(map.values());
  }, [filtered, groupByContact]);

  return (
    <div className="space-y-4">
      {/* Search + filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <input
          type="text"
          placeholder="Search by contact, phone, email, summary, or notes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-blue-300"
          style={{ background: "#fff", border: "1.5px solid var(--border)", color: "var(--brand-navy)" }}
        />

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as RoleFilter)}
          className="rounded-xl px-4 py-2.5 text-sm font-medium cursor-pointer"
          style={{ background: "#fff", border: "1.5px solid var(--border)", color: "var(--brand-navy)" }}
        >
          <option value="ALL">All roles</option>
          <option value="PARENT">Parent</option>
          <option value="TEACHER">Teacher</option>
          <option value="PRINCIPAL">Principal</option>
          <option value="OTHER">Other</option>
        </select>

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xl px-3 py-2.5 text-sm font-medium"
            style={{ background: "#fff", border: "1.5px solid var(--border)", color: "var(--brand-navy)" }}
          />
          <span className="text-sm" style={{ color: "var(--muted)" }}>to</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xl px-3 py-2.5 text-sm font-medium"
            style={{ background: "#fff", border: "1.5px solid var(--border)", color: "var(--brand-navy)" }}
          />
        </div>

        <label className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-medium cursor-pointer" style={{ background: "#fff", border: "1.5px solid var(--border)", color: "var(--brand-navy)" }}>
          <input
            type="checkbox"
            checked={groupByContact}
            onChange={(e) => setGroupByContact(e.target.checked)}
            className="h-4 w-4"
          />
          Group by contact
        </label>
      </div>

      <p className="text-sm font-medium" style={{ color: "var(--muted)" }}>
        {filtered.length} consultation{filtered.length !== 1 ? "s" : ""} found
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-2xl p-12 text-center shadow-sm" style={{ background: "#fff", border: "1.5px solid var(--border)" }}>
          <p className="font-semibold" style={{ color: "var(--muted)" }}>No consultations match your search.</p>
        </div>
      ) : groupByContact && grouped ? (
        <div className="space-y-3">
          {grouped.map((g) => {
            const isOpen = expandedContacts.has(g.contactId);
            return (
              <div key={g.contactId} className="rounded-2xl overflow-hidden shadow-sm" style={{ border: "1.5px solid var(--border)" }}>
                <button
                  onClick={() => toggleContact(g.contactId)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left"
                  style={{ background: "var(--brand-navy)", color: "#fff" }}
                >
                  <span className="font-semibold">
                    {g.contactName} <span className="ml-2 font-normal opacity-80">{g.phone}</span>
                  </span>
                  <span className="flex items-center gap-2 text-xs font-semibold">
                    {g.items.length} consultation{g.items.length !== 1 ? "s" : ""}
                    <span className={`inline-block transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}>▾</span>
                  </span>
                </button>
                {isOpen && (
                  <ConsultationRows
                    rows={g.items}
                    expandedId={expandedId}
                    setExpandedId={setExpandedId}
                    setEditingId={setEditingId}
                  />
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden shadow-sm" style={{ border: "1.5px solid var(--border)" }}>
          <ConsultationRows
            rows={filtered}
            expandedId={expandedId}
            setExpandedId={setExpandedId}
            setEditingId={setEditingId}
          />
        </div>
      )}

      <NewConsultationModal
        open={editingId !== undefined}
        onClose={() => setEditingId(undefined)}
        consultationId={editingId}
      />
    </div>
  );
}

function ConsultationRows({
  rows,
  expandedId,
  setExpandedId,
  setEditingId,
}: {
  rows: ConsultationRow[];
  expandedId: number | null;
  setExpandedId: (id: number | null) => void;
  setEditingId: (id: number | undefined) => void;
}) {
  return (
    <table className="w-full text-sm">
      <tbody>
        {rows.map((c, i) => {
          const isOpen = expandedId === c.id;
          return (
            <>
              <tr
                key={c.id}
                onClick={() => setExpandedId(isOpen ? null : c.id)}
                className="cursor-pointer transition-colors"
                style={{
                  background: isOpen ? "#eef2ff" : i % 2 === 0 ? "#fff" : "#f8fafc",
                  borderBottom: isOpen ? "none" : "1px solid var(--border)",
                }}
              >
                <td className="px-4 py-3 whitespace-nowrap font-medium" style={{ color: "var(--muted)" }}>
                  {fmtDate(c.occurredAt)}
                </td>
                <td className="px-4 py-3 font-semibold" style={{ color: "var(--brand-navy)" }}>
                  {c.contactName}
                  <span className="ml-2 rounded-full px-2 py-0.5 text-[10px] font-semibold" style={{ background: "#e0e7ff", color: "#4338ca" }}>
                    {ROLE_LABEL[c.role]}
                  </span>
                </td>
                <td className="px-4 py-3 hidden text-xs sm:table-cell" style={{ color: "var(--muted)" }}>
                  {c.summary || "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  <span
                    className="inline-block transition-transform duration-200"
                    style={{ transform: isOpen ? "rotate(180deg)" : "rotate(0deg)", color: "var(--muted)" }}
                  >
                    ▾
                  </span>
                </td>
              </tr>

              {isOpen && (
                <tr key={`${c.id}-detail`} style={{ borderBottom: "1px solid var(--border)" }}>
                  <td colSpan={4} className="px-6 py-4" style={{ background: "#eef2ff" }}>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Detail label="Contact" value={c.contactName} />
                      <Detail label="Role" value={ROLE_LABEL[c.role]} />
                      <Detail label="Phone" value={c.phone || "—"} />
                      <Detail label="Email" value={c.email || "—"} />
                      <Detail label="Occurred" value={fmtDateTime(c.occurredAt)} />
                      <Detail
                        label="Follow-up"
                        value={c.followUpAt ? `${fmtDateTime(c.followUpAt)}${c.followUpCompleted ? " (completed)" : ""}` : "—"}
                      />
                      {c.leadName && <Detail label="Linked lead" value={c.leadName} />}
                      <Detail label="Summary" value={c.summary || "—"} wide />
                      <Detail label="Notes" value={c.notes || "—"} wide />
                    </div>
                    <div className="mt-4 flex justify-end">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingId(c.id);
                        }}
                        className="rounded-full px-3 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                        style={{ background: "var(--brand-navy)" }}
                      >
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              )}
            </>
          );
        })}
      </tbody>
    </table>
  );
}

function Detail({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <p className="text-xs font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--muted)" }}>
        {label}
      </p>
      <p className="text-sm font-medium whitespace-pre-wrap" style={{ color: "var(--brand-navy)" }}>
        {value}
      </p>
    </div>
  );
}
