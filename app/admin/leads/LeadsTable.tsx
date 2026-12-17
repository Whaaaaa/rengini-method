"use client";

import { useState, useOptimistic, useTransition } from "react";
import { format } from "date-fns";
import { NewConsultationModal } from "@/app/admin/parts/NewConsultationModal";
import { leadSourceLabel } from "@/lib/leadSources";

type LeadStatus =
  | "NEW"
  | "LEFT_A_MESSAGE"
  | "CONSULTED"
  | "CONSULTATION_SCHEDULED"
  | "ENROLLED"
  | "NOT_INTERESTED";

const STATUS_META: Record<LeadStatus, { label: string; bg: string; text: string }> = {
  NEW:                    { label: "New",                    bg: "#e0e7ff", text: "#4338ca" },
  LEFT_A_MESSAGE:         { label: "Left a message",         bg: "#ede9fe", text: "#5b21b6" },
  CONSULTED:              { label: "Consulted",              bg: "#fef3c7", text: "#92400e" },
  CONSULTATION_SCHEDULED: { label: "Consultation Scheduled", bg: "#dbeafe", text: "#1d4ed8" },
  ENROLLED:               { label: "Enrolled",              bg: "#d1fae5", text: "#065f46" },
  NOT_INTERESTED:         { label: "Not Interested",        bg: "#f3f4f6", text: "#6b7280" },
};

const STATUS_OPTIONS = Object.entries(STATUS_META) as [LeadStatus, { label: string }][];

type LeadInquiryType = "PARENT" | "SCHOOL";

const INQUIRY_TYPE_LABEL: Record<LeadInquiryType, string> = {
  PARENT: "Parent",
  SCHOOL: "School",
};

type Lead = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  referralSource: string;
  message: string | null;
  notes: string | null;
  status: LeadStatus;
  inquiryType: LeadInquiryType;
  leadSource: string | null;
  createdAt: Date;
};

async function patchLeadStatus(id: number, status: LeadStatus) {
  const res = await fetch(`/api/leads/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error("Failed to update status");
}

async function patchLeadNotes(id: number, notes: string) {
  const res = await fetch(`/api/leads/${id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ notes }),
  });
  if (!res.ok) throw new Error("Failed to update notes");
}

async function deleteLead(id: number) {
  const res = await fetch(`/api/leads/${id}`, { method: "DELETE" });
  if (!res.ok) throw new Error("Failed to delete lead");
}

export default function LeadsTable({ leads: initialLeads }: { leads: Lead[] }) {
  const [leads, setLeads] = useState(initialLeads);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [schedulingLead, setSchedulingLead] = useState<Lead | null>(null);
  const [statuses, setStatuses] = useState<Record<number, LeadStatus>>(
    Object.fromEntries(initialLeads.map((l) => [l.id, l.status]))
  );
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Lead | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>(
    Object.fromEntries(initialLeads.map((l) => [l.id, l.notes ?? ""]))
  );
  const [savedNotes, setSavedNotes] = useState<Record<number, string>>(
    Object.fromEntries(initialLeads.map((l) => [l.id, l.notes ?? ""]))
  );
  const [savingNotesId, setSavingNotesId] = useState<number | null>(null);
  const [, startTransition] = useTransition();

  const toggle = (id: number) => setExpandedId((prev) => (prev === id ? null : id));

  function handleSaveNotes(lead: Lead) {
    const value = notesDraft[lead.id] ?? "";
    setSavingNotesId(lead.id);
    startTransition(async () => {
      try {
        await patchLeadNotes(lead.id, value);
        setSavedNotes((prev) => ({ ...prev, [lead.id]: value }));
      } catch {
        alert("Failed to save notes. Please try again.");
      } finally {
        setSavingNotesId(null);
      }
    });
  }

  function handleStatusChange(lead: Lead, newStatus: LeadStatus) {
    setStatuses((prev) => ({ ...prev, [lead.id]: newStatus }));
    startTransition(async () => {
      try {
        await patchLeadStatus(lead.id, newStatus);
      } catch {
        // revert on failure
        setStatuses((prev) => ({ ...prev, [lead.id]: lead.status }));
      }
    });
  }

  function confirmDelete() {
    if (!deleteTarget) return;
    const lead = deleteTarget;
    setDeleteError(null);
    setDeletingId(lead.id);
    startTransition(async () => {
      try {
        await deleteLead(lead.id);
        setLeads((prev) => prev.filter((l) => l.id !== lead.id));
        if (expandedId === lead.id) setExpandedId(null);
        setDeleteTarget(null);
      } catch {
        setDeleteError("Failed to delete lead. Please try again.");
      } finally {
        setDeletingId(null);
      }
    });
  }

  return (
    <>
      <div className="rounded-2xl shadow-sm overflow-hidden" style={{ border: "1.5px solid var(--border)" }}>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ background: "var(--brand-navy)", color: "#fff" }}>
              <th className="px-4 py-3 text-left font-bold text-xs uppercase tracking-wider">Date</th>
              <th className="px-4 py-3 text-left font-bold text-xs uppercase tracking-wider">Name</th>
              <th className="px-4 py-3 text-left font-bold text-xs uppercase tracking-wider hidden sm:table-cell">Email</th>
              <th className="px-4 py-3 text-left font-bold text-xs uppercase tracking-wider">Status</th>
              <th className="px-4 py-3"></th>
              <th className="w-8 px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {leads.map((lead, i) => {
              const isOpen = expandedId === lead.id;
              const currentStatus = statuses[lead.id];
              const meta = STATUS_META[currentStatus];

              return (
                <>
                  <tr
                    key={lead.id}
                    onClick={() => toggle(lead.id)}
                    className="cursor-pointer transition-colors"
                    style={{
                      background: isOpen ? "#eef2ff" : i % 2 === 0 ? "#fff" : "#f8fafc",
                      borderBottom: isOpen ? "none" : "1px solid var(--border)",
                    }}
                  >
                    <td className="px-4 py-3 whitespace-nowrap font-medium" style={{ color: "var(--muted)" }}>
                      {format(new Date(lead.createdAt), "MMM d, yyyy")}
                    </td>
                    <td className="px-4 py-3 font-semibold" style={{ color: "var(--brand-navy)" }}>
                      {lead.name}
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <a
                        href={`mailto:${lead.email}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium hover:underline"
                        style={{ color: "var(--primary)" }}
                      >
                        {lead.email}
                      </a>
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={currentStatus}
                        onChange={(e) => handleStatusChange(lead, e.target.value as LeadStatus)}
                        className="rounded-full border-0 px-2 py-1 text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1"
                        style={{
                          background: meta.bg,
                          color: meta.text,
                        }}
                      >
                        {STATUS_OPTIONS.map(([val, { label }]) => (
                          <option key={val} value={val}>{label}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => setSchedulingLead(lead)}
                        className="whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition-colors"
                        style={{
                          background: "var(--brand-navy)",
                          color: "#fff",
                          opacity: currentStatus === "ENROLLED" || currentStatus === "NOT_INTERESTED" ? 0.5 : 1,
                        }}
                      >
                        Schedule
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className="inline-block transition-transform duration-200"
                        style={{
                          transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                          color: "var(--muted)",
                        }}
                      >
                        ▾
                      </span>
                    </td>
                  </tr>

                  {isOpen && (
                    <tr key={`${lead.id}-detail`} style={{ borderBottom: "1px solid var(--border)" }}>
                      <td colSpan={6} className="px-6 py-4" style={{ background: "#eef2ff" }}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <Detail label="Full name" value={lead.name} />
                          <Detail
                            label="Email"
                            value={
                              <a
                                href={`mailto:${lead.email}`}
                                className="hover:underline"
                                style={{ color: "var(--primary)" }}
                              >
                                {lead.email}
                              </a>
                            }
                          />
                          <Detail label="Phone" value={lead.phone ?? "—"} />
                          <Detail label="Inquiry type" value={INQUIRY_TYPE_LABEL[lead.inquiryType]} />
                          <Detail label="Heard about us" value={lead.referralSource} />
                          <Detail label="Came in through" value={leadSourceLabel(lead.leadSource)} />
                          <Detail
                            label="Submitted"
                            value={format(new Date(lead.createdAt), "MMM d, yyyy 'at' h:mm a")}
                          />
                          <Detail label="Message" value={lead.message ?? "—"} wide />
                        </div>

                        <div className="mt-4" onClick={(e) => e.stopPropagation()}>
                          <p className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: "var(--muted)" }}>
                            Notes
                          </p>
                          <textarea
                            rows={3}
                            value={notesDraft[lead.id] ?? ""}
                            onChange={(e) =>
                              setNotesDraft((prev) => ({ ...prev, [lead.id]: e.target.value }))
                            }
                            placeholder="Reminders about your conversations with this lead…"
                            className="w-full rounded-lg border px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2"
                            style={{ borderColor: "var(--border)" }}
                          />
                          <div className="mt-1.5 flex items-center justify-end gap-2">
                            {(notesDraft[lead.id] ?? "") !== (savedNotes[lead.id] ?? "") && (
                              <span className="text-[11px] font-medium" style={{ color: "var(--muted)" }}>
                                Unsaved changes
                              </span>
                            )}
                            <button
                              onClick={() => handleSaveNotes(lead)}
                              disabled={
                                savingNotesId === lead.id ||
                                (notesDraft[lead.id] ?? "") === (savedNotes[lead.id] ?? "")
                              }
                              className="rounded-full px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50"
                              style={{ background: "var(--brand-navy)", color: "#fff" }}
                            >
                              {savingNotesId === lead.id ? "Saving…" : "Save notes"}
                            </button>
                          </div>
                        </div>

                        <div className="mt-4 flex justify-end">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteError(null);
                              setDeleteTarget(lead);
                            }}
                            disabled={deletingId === lead.id}
                            className="rounded-full border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            {deletingId === lead.id ? "Deleting…" : "Delete lead"}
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
      </div>

      <NewConsultationModal
        open={schedulingLead !== null}
        onClose={() => setSchedulingLead(null)}
        defaultContactName={schedulingLead?.name}
        defaultPhone={schedulingLead?.phone}
        defaultEmail={schedulingLead?.email}
        leadId={schedulingLead?.id}
      />

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && deletingId === null) setDeleteTarget(null);
          }}
        >
          <div className="my-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold" style={{ color: "var(--brand-navy)" }}>
              Delete lead?
            </h2>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
              This permanently deletes the lead from{" "}
              <span className="font-semibold" style={{ color: "var(--brand-navy)" }}>
                {deleteTarget.name}
              </span>
              . This cannot be undone.
            </p>

            {deleteError && (
              <p className="mt-3 text-xs font-semibold text-red-600">{deleteError}</p>
            )}

            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deletingId !== null}
                className="rounded-xl border px-4 py-2 text-sm font-medium transition hover:bg-neutral-50 disabled:opacity-50"
                style={{ borderColor: "var(--border)", color: "var(--brand-navy)" }}
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deletingId !== null}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {deletingId !== null ? "Deleting…" : "Yes, delete lead"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Detail({
  label,
  value,
  wide,
}: {
  label: string;
  value: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <p className="text-xs font-bold uppercase tracking-wider mb-0.5" style={{ color: "var(--muted)" }}>
        {label}
      </p>
      <p className="text-sm font-medium" style={{ color: "var(--brand-navy)" }}>
        {value}
      </p>
    </div>
  );
}
