// app/parts/NewConsultationModal.tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { formatInTimeZone } from "date-fns-tz";
import { addDays } from "date-fns";

const LA_TZ = "America/Los_Angeles";

type ConsultationRole = "PARENT" | "TEACHER" | "PRINCIPAL" | "OTHER";

type Props = {
  open: boolean;
  onClose: () => void;
  // Optional defaults when launching from a specific context
  defaultContactName?: string | null;
  defaultPhone?: string | null;
  defaultEmail?: string | null;
  defaultOccurredAt?: string; // ISO (UTC from server, or LA-UTC etc. as an instant)
  leadId?: number; // when set, links the consultation to a lead and auto-updates lead status
  consultationId?: number; // when set, edits an existing consultation instead of creating one
};

const ROLE_OPTIONS: { value: ConsultationRole; label: string }[] = [
  { value: "PARENT", label: "Parent" },
  { value: "TEACHER", label: "Teacher" },
  { value: "PRINCIPAL", label: "Principal" },
  { value: "OTHER", label: "Other" },
];

// Format a Date (instant) as LA local string for <input type="datetime-local">
function toLaInputValue(date: Date) {
  return formatInTimeZone(date, LA_TZ, "yyyy-MM-dd'T'HH:mm");
}

export function NewConsultationModal({
  open,
  onClose,
  defaultContactName,
  defaultPhone,
  defaultEmail,
  defaultOccurredAt,
  leadId,
  consultationId,
}: Props) {
  const router = useRouter();
  const isEdit = consultationId != null;

  const [contactName, setContactName] = useState("");
  const [role, setRole] = useState<ConsultationRole>("PARENT");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [summary, setSummary] = useState("");
  const [notes, setNotes] = useState("");
  const [occurredAt, setOccurredAt] = useState("");   // LA local string
  const [followUpAt, setFollowUpAt] = useState("");   // LA local string
  const [scheduleFollowUp, setScheduleFollowUp] = useState(true);
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);

  // Reset/populate when opened
  useEffect(() => {
    if (!open) return;
    setLoading(false);

    if (consultationId != null) {
      // Edit mode: fetch the existing consultation and prefill everything
      setFetching(true);
      fetch(`/api/consultations/${consultationId}`)
        .then((r) => r.json())
        .then((d) => {
          if (!d?.ok) throw new Error(d?.error || "Failed to load consultation");
          const c = d.consultation;
          setContactName(c.contactName ?? "");
          setRole((c.role as ConsultationRole) ?? "PARENT");
          setPhone(c.phone ?? "");
          setEmail(c.email ?? "");
          setSummary(c.summary ?? "");
          setNotes(c.notes ?? "");
          setOccurredAt(toLaInputValue(new Date(c.occurredAt)));
          if (c.followUpAt) {
            setFollowUpAt(toLaInputValue(new Date(c.followUpAt)));
            setScheduleFollowUp(true);
          } else {
            setFollowUpAt("");
            setScheduleFollowUp(false);
          }
        })
        .catch((err) => {
          console.error(err);
          alert("Failed to load consultation.");
        })
        .finally(() => setFetching(false));
      return;
    }

    setContactName(defaultContactName ?? "");
    setPhone(defaultPhone ?? "");
    setEmail(defaultEmail ?? "");
    setSummary("");
    setNotes("");

    // Base instant in time: from defaultOccurredAt or "now"
    const baseInstant = defaultOccurredAt
      ? new Date(defaultOccurredAt) // treat as an instant (usually UTC from DB)
      : new Date();                 // now

    // Consultation time in LA for the input
    const occurredLa = toLaInputValue(baseInstant);
    setOccurredAt(occurredLa);

    // Follow-up: 7 days after the same instant, shown in LA
    const followInstant = addDays(baseInstant, 7);
    const followLa = toLaInputValue(followInstant);
    setFollowUpAt(followLa);

    setScheduleFollowUp(true); // checkbox on by default
    setRole("PARENT");
  }, [open, consultationId, defaultContactName, defaultPhone, defaultEmail, defaultOccurredAt]);

  if (!open) return null;

  async function handleSave() {
    if (!contactName.trim()) {
      alert("Please enter a contact name.");
      return;
    }
    if (!phone.trim()) {
      alert("Please enter a phone number.");
      return;
    }
    if (!occurredAt) {
      alert("Please enter the date/time of the consultation.");
      return;
    }

    setLoading(true);
    try {
      const body = {
        contactName: contactName.trim(),
        role,
        phone: phone.trim(),
        email: email.trim() || undefined,
        summary: summary.trim() || undefined,
        notes: notes.trim() || undefined,
        // These strings are LA wall-clock values: "yyyy-MM-ddTHH:mm"
        occurredAt,
        followUpAt:
          scheduleFollowUp && followUpAt ? followUpAt : undefined,
        leadId: leadId ?? undefined,
      };

      const res = await fetch(
        isEdit ? `/api/consultations/${consultationId}` : "/api/consultations",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        },
      );

      const j = await res.json().catch(() => null);
      if (!res.ok || !j?.ok) {
        throw new Error(j?.error || "Failed to save consultation");
      }

      router.refresh();
      onClose();
    } catch (err) {
      console.error(err);
      alert("Something went wrong while saving the consultation.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
      <div className="my-auto max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-neutral-100 bg-white p-5 shadow-2xl">
        <h2 className="mb-2 text-lg font-semibold text-neutral-900">
          {isEdit ? "Edit consultation" : leadId ? "Schedule consultation" : "New consultation"}
        </h2>
        <p className="mb-4 text-xs text-neutral-600">
          {isEdit
            ? "Update the details of this consultation."
            : leadId
            ? "Book a consultation for this lead. The lead status will update to Consultation Scheduled automatically."
            : "Log a conversation with a parent, teacher, or principal and set a reminder for a follow-up call."}
        </p>
        {fetching && (
          <p className="mb-4 text-xs text-neutral-400">Loading…</p>
        )}

        <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-neutral-700">
              Contact name
            </label>
            <input
              type="text"
              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="e.g. Mrs. Cohen"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-700">
              Role
            </label>
            <select
              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
              value={role}
              onChange={(e) => setRole(e.target.value as ConsultationRole)}
            >
              {ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-700">
              Phone
            </label>
            <input
              type="tel"
              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(555) 555-5555"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-700">
              Email (optional)
            </label>
            <input
              type="email"
              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 block text-[11px] font-medium text-neutral-700">
              Short summary (optional)
            </label>
            <input
              type="text"
              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="e.g. Progress update, behavior concerns, scheduling"
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-700">
              Consultation time (LA)
            </label>
            <input
              type="datetime-local"
              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
              value={occurredAt}
              onChange={(e) => setOccurredAt(e.target.value)}
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label className="block text-[11px] font-medium text-neutral-700">
                Follow-up reminder (LA)
              </label>
              <label className="flex items-center gap-1 text-[10px] font-medium text-neutral-700">
                <input
                  type="checkbox"
                  className="h-3 w-3 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-500"
                  checked={scheduleFollowUp}
                  onChange={(e) => setScheduleFollowUp(e.target.checked)}
                />
                <span>Schedule follow-up</span>
              </label>
            </div>
            <input
              type="datetime-local"
              className={
                "w-full rounded-lg border px-2 py-1.5 text-xs shadow-sm focus:outline-none focus:ring-2 " +
                (scheduleFollowUp
                  ? "border-neutral-200 bg-white focus:border-emerald-500 focus:ring-emerald-500/70"
                  : "border-neutral-200 bg-neutral-50 text-neutral-400")
              }
              value={followUpAt}
              onChange={(e) => setFollowUpAt(e.target.value)}
              disabled={!scheduleFollowUp}
            />
          </div>
        </div>

        <div className="mb-4">
          <label className="mb-1 block text-[11px] font-medium text-neutral-700">
            Notes (optional)
          </label>
          <textarea
            className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/70"
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Key points from the conversation, agreements, concerns, etc."
          />
        </div>

        <div className="flex flex-col gap-2 text-sm sm:flex-row sm:justify-end">
          <button
            type="button"
            className="w-full rounded-full border border-neutral-200 bg-white px-4 py-2 font-medium text-neutral-700 shadow-sm hover:border-neutral-300 sm:w-auto"
            onClick={onClose}
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="button"
            className="w-full rounded-full bg-emerald-600 px-4 py-2 font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70 sm:w-auto"
            onClick={handleSave}
            disabled={loading || fetching}
          >
            {loading ? "Saving…" : isEdit ? "Save changes" : "Save consultation"}
          </button>
        </div>
      </div>
    </div>
  );
}
