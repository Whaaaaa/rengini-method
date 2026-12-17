"use client";

import type { CalendarAppt, CalendarConsultation } from "./CalendarGridClient";

const LA_TZ = "America/Los_Angeles";

function fmtTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: LA_TZ,
  }).format(new Date(iso));
}

function fmtTimeRange(start: string, end: string): string {
  const fmt = new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: LA_TZ,
  });
  return `${fmt.format(new Date(start))} – ${fmt.format(new Date(end))}`;
}

export default function DayAgenda({
  sessions,
  consultations,
  followUps,
  onSessionClick,
  onSessionComplete,
  onConsultationClick,
  onFollowUpClick,
}: {
  sessions: CalendarAppt[];
  consultations: CalendarConsultation[];
  followUps: CalendarConsultation[];
  onSessionClick: (a: CalendarAppt) => void;
  onSessionComplete: (a: CalendarAppt) => void;
  onConsultationClick: (c: CalendarConsultation) => void;
  onFollowUpClick: (c: CalendarConsultation) => void;
}) {
  const isEmpty = sessions.length === 0 && consultations.length === 0 && followUps.length === 0;

  if (isEmpty) {
    return <p className="px-1 py-6 text-center text-sm text-neutral-400">Nothing scheduled.</p>;
  }

  return (
    <div className="space-y-1.5">
      {sessions.map((s) => (
        <button
          key={`session-${s.id}`}
          type="button"
          onClick={() => onSessionClick(s)}
          className={`w-full rounded-lg border-l-[3px] px-3 py-2 text-left text-xs transition-opacity hover:opacity-80 ${
            s.status === "canceled"
              ? "border-l-neutral-300 bg-neutral-50 text-neutral-500 opacity-60"
              : s.isExtended && s.extendedIsFree
              ? "border-l-purple-500 bg-purple-50 text-purple-900"
              : s.isExtended
              ? "border-l-orange-500 bg-orange-50 text-orange-900"
              : "border-l-blue-500 bg-blue-50 text-blue-900"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold">
              {fmtTimeRange(s.startsAt, s.endsAt)}{" "}
              <span className="font-medium opacity-80">{s.studentName ?? "—"}</span>
              {s.sessionNumber != null && <span className="opacity-60"> #{s.sessionNumber}</span>}
            </div>
            <div className="flex items-center gap-1.5">
              {s.isExtended && (
                <span className="rounded bg-white/60 px-1 text-[9px] font-bold uppercase tracking-wide">Ext</span>
              )}
              {s.onHoliday && (
                <span className="rounded bg-red-100 px-1 text-[9px] font-semibold text-red-700">Holiday</span>
              )}
              {s.completed && <span className="text-[10px] font-bold text-emerald-600">✓</span>}
              {s.status === "canceled" && <span className="text-[9px] opacity-70">canceled</span>}
              {new Date(s.startsAt) <= new Date() && s.status !== "canceled" && (
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    onSessionComplete(s);
                  }}
                  className="rounded-full border border-emerald-200 bg-white/80 px-1.5 py-0 text-[10px] font-medium text-emerald-700 hover:bg-emerald-50"
                >
                  {s.completed ? "Update" : "Complete"}
                </span>
              )}
            </div>
          </div>
          {s.notes && <p className="mt-1 text-[11px] opacity-80">{s.notes}</p>}
        </button>
      ))}

      {consultations.map((c) => (
        <button
          key={`consult-${c.id}`}
          type="button"
          onClick={() => onConsultationClick(c)}
          className="w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left text-xs text-amber-900 transition hover:border-amber-300"
        >
          <div className="font-semibold">
            📋 {fmtTime(c.occurredAt)} <span className="font-medium opacity-80">{c.contactName}</span>
            {c.phone && <span className="opacity-60"> · {c.phone}</span>}
          </div>
          {c.summary && <p className="mt-0.5 text-[11px] opacity-80">{c.summary}</p>}
          {c.notes && <p className="mt-0.5 text-[11px] italic opacity-70">{c.notes}</p>}
        </button>
      ))}

      {followUps.map((c) => {
        const overdue = new Date(c.followUpAt as string) < new Date();
        return (
          <button
            key={`followup-${c.id}`}
            type="button"
            onClick={() => onFollowUpClick(c)}
            className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition hover:border-amber-400 ${
              overdue ? "border-red-200 bg-red-50 text-red-800" : "border-amber-300 bg-amber-100 text-amber-900"
            }`}
          >
            <div className="font-semibold">
              {overdue ? "⚠ " : "↩ "}
              {fmtTime(c.followUpAt as string)} <span className="font-medium opacity-80">{c.contactName}</span>
              {c.phone && <span className="opacity-60"> · {c.phone}</span>}
            </div>
          </button>
        );
      })}
    </div>
  );
}
