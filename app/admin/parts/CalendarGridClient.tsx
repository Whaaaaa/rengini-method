"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import { fromZonedTime } from "date-fns-tz";
import { MarkCompleteModal, MarkCompleteTarget } from "./MarkCompleteModal";
import { NewConsultationModal } from "./NewConsultationModal";
import DayAgenda from "./DayAgenda";

export type CalendarAppt = {
  id: number;
  studentId: number | null;
  startsAt: string;
  endsAt: string;
  studentName: string | null;
  status: string;
  onHoliday: boolean;
  completed: boolean;
  topicOneWord: string | null;
  notes: string | null;
  sessionNumber?: number;
  isExtended?: boolean;
  extendedIsFree?: boolean;
};

type HolidayDayBanner = { start: string; end: string; title: string };

export type CalendarConsultation = {
  id: number;
  occurredAt: string;
  contactName: string;
  role: "PARENT" | "TEACHER" | "PRINCIPAL" | "OTHER";
  phone: string | null;
  summary: string | null;
  notes: string | null;
  followUpAt: string | null;
};

type SimpleSession = {
  id: number;
  startsAt: string;
  endsAt: string;
  status: string;
  sessionNumber: number | null;
  isExtended: boolean | null;
  extendedIsFree: boolean | null;
  topicOneWord: string | null;
};

type ViewMode = "month" | "week" | "day" | "list";

type Props = {
  days: string[];
  monthLabel: string;
  appointments: CalendarAppt[];
  holidayDayBanners: HolidayDayBanner[];
  timeZone: string;
  consultations: CalendarConsultation[];
  viewMode?: ViewMode;
};

const LA_TZ = "America/Los_Angeles";

// All time/date display uses native Intl to avoid date-fns-tz DST issues in browsers.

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

function fmtDateLong(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: LA_TZ,
  }).format(new Date(iso));
}

function fmtDateShort(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: LA_TZ,
  }).format(new Date(iso));
}

// "YYYY-MM-DD" key in LA timezone
function laDateKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: LA_TZ }).format(new Date(iso));
}

// "YYYY-MM-DDTHH:mm" for <input type="datetime-local">
function toDatetimeLocal(iso: string): string {
  const d = new Date(iso);
  const date = new Intl.DateTimeFormat("en-CA", { timeZone: LA_TZ }).format(d);
  const raw = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: LA_TZ,
  }).format(d);
  // Some browsers return "24:00" for midnight — normalise to "00:00"
  const [h, m] = raw.split(":").map(Number);
  const hh = String(h === 24 ? 0 : h).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return `${date}T${hh}:${mm}`;
}

function findHolidayForDay(dayKey: string, banners: HolidayDayBanner[]) {
  return banners.find((h) => dayKey >= h.start && dayKey <= h.end) ?? null;
}

function todayKeyLA() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: LA_TZ }).format(new Date());
}

// ─── Session detail + reschedule panel ────────────────────────────────────────
function SessionDetailPanel({
  target,
  onClose,
  onComplete,
  onRefresh,
}: {
  target: CalendarAppt;
  onClose: () => void;
  onComplete: (a: CalendarAppt) => void;
  onRefresh: () => void;
}) {
  const [active, setActive] = useState<CalendarAppt>(target);
  const [newDT, setNewDT] = useState("");
  const [loading, setLoading] = useState(false);
  const [allSessions, setAllSessions] = useState<SimpleSession[]>([]);
  const [fetching, setFetching] = useState(false);

  // Sync to new target when a different card is clicked
  useEffect(() => {
    setActive(target);
  }, [target.id]);

  // Prefill datetime input from active session
  useEffect(() => {
    setNewDT(toDatetimeLocal(active.startsAt));
  }, [active.id, active.startsAt]);

  // Fetch all sessions for this student
  useEffect(() => {
    if (!target.studentId) return;
    setFetching(true);
    fetch(`/api/appointments?studentId=${target.studentId}`)
      .then((r) => r.json())
      .then((d) => { if (d.ok) setAllSessions(d.appointments ?? []); })
      .catch(console.error)
      .finally(() => setFetching(false));
  }, [target.studentId]);

  async function reschedule(mode: "single" | "series") {
    if (!newDT) { alert("Choose a new date & time."); return; }
    const newStart = fromZonedTime(newDT, LA_TZ);
    if (isNaN(newStart.getTime())) { alert("Invalid date/time."); return; }
    setLoading(true);
    try {
      const res = await fetch("/api/appointments/reschedule", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ appointmentId: active.id, mode, newStartISO: newStart.toISOString() }),
      });
      if (!res.ok) throw new Error(await res.text());
      onRefresh();
    } catch (err) {
      console.error(err);
      alert("Failed to reschedule.");
    } finally {
      setLoading(false);
    }
  }

  const now = new Date();
  const isPast = new Date(active.startsAt) <= now && active.status !== "canceled";

  const sessionLabel = active.isExtended
    ? active.extendedIsFree ? "Extended (free)" : "Extended (paid)"
    : active.sessionNumber != null
    ? `Session #${active.sessionNumber}`
    : "Session";

  return (
    <div className="fixed inset-y-0 right-0 z-50 flex w-[400px] flex-col overflow-hidden border-l border-neutral-200 bg-white shadow-2xl">
      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-2 border-b border-neutral-100 bg-slate-50 px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-neutral-900">
            {target.studentName ?? "—"}
          </h2>
          <p className="text-[11px] text-neutral-400">
            {fetching ? "Loading sessions…" : `${allSessions.length} sessions total`}
          </p>
        </div>
        <div className="flex flex-shrink-0 items-center gap-2">
          {target.studentId && (
            <a
              href={`/admin/students/${target.studentId}`}
              className="rounded-full bg-blue-600 px-3 py-1 text-[11px] font-semibold text-white hover:bg-blue-700"
            >
              View page →
            </a>
          )}
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {/* ── Active session info ── */}
        <div className="border-b border-neutral-100 px-4 py-3">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
            {sessionLabel}
          </div>
          <div className="text-sm font-semibold text-neutral-900">
            {fmtDateLong(active.startsAt)}
          </div>
          <div className="mt-0.5 text-sm text-neutral-500">
            {fmtTimeRange(active.startsAt, active.endsAt)}
            {active.onHoliday && (
              <span className="ml-2 text-[11px] font-semibold text-red-600">(holiday)</span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {active.completed && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                ✓ Completed{active.topicOneWord ? ` · ${active.topicOneWord}` : ""}
              </span>
            )}
            {!active.completed && active.status !== "canceled" && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-amber-200">
                Upcoming
              </span>
            )}
            {active.status === "canceled" && (
              <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-[10px] font-semibold text-neutral-500">
                Canceled
              </span>
            )}
          </div>
          {active.notes && (
            <p className="mt-2 rounded-lg border border-neutral-100 bg-neutral-50 px-3 py-2 text-xs leading-relaxed text-neutral-600">
              {active.notes}
            </p>
          )}
          {isPast && (
            <button
              type="button"
              onClick={() => onComplete(active)}
              className="mt-3 w-full rounded-full border border-emerald-200 bg-white px-3 py-2 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-50"
            >
              {active.completed ? "Update notes" : "Mark complete"}
            </button>
          )}
        </div>

        {/* ── Inline reschedule ── */}
        <div className="border-b border-neutral-100 px-4 py-3">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
            Reschedule
          </div>
          <label className="mb-1 block text-[11px] font-medium text-neutral-500">
            New date &amp; time (America/Los_Angeles)
          </label>
          <input
            type="datetime-local"
            className="w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-200"
            value={newDT}
            onChange={(e) => setNewDT(e.target.value)}
          />
          <div className="mt-2 flex flex-col gap-1.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => reschedule("single")}
              className="w-full rounded-full bg-blue-600 px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
            >
              {loading ? "Saving…" : "Reschedule this session only"}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => reschedule("series")}
              className="w-full rounded-full bg-emerald-600 px-4 py-2 text-[12px] font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {loading ? "Saving…" : "This + all subsequent sessions"}
            </button>
          </div>
        </div>

        {/* ── All sessions list ── */}
        <div>
          <div className="sticky top-0 border-b border-neutral-100 bg-white px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-neutral-400">
            All sessions{allSessions.length > 0 ? ` (${allSessions.length})` : ""}
          </div>
          {allSessions.length === 0 && !fetching && (
            <p className="px-4 py-4 text-xs text-neutral-400">No sessions found.</p>
          )}
          <ul className="divide-y divide-neutral-50">
            {allSessions.map((s) => {
              const isActive = s.id === active.id;
              const isDone = !!s.topicOneWord;
              return (
                <li
                  key={s.id}
                  className={`cursor-pointer px-4 py-2.5 text-xs transition-colors ${
                    isActive
                      ? "border-l-2 border-blue-500 bg-blue-50"
                      : "hover:bg-neutral-50"
                  }`}
                  onClick={() =>
                    setActive({
                      id: s.id,
                      studentId: target.studentId,
                      startsAt: s.startsAt,
                      endsAt: s.endsAt,
                      studentName: target.studentName,
                      status: s.status,
                      onHoliday: false,
                      completed: isDone,
                      topicOneWord: s.topicOneWord,
                      notes: null,
                      sessionNumber: s.sessionNumber ?? undefined,
                      isExtended: s.isExtended ?? undefined,
                      extendedIsFree: s.extendedIsFree ?? undefined,
                    })
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-baseline gap-1.5">
                        <span className="font-semibold text-neutral-800">
                          {s.sessionNumber != null ? `#${s.sessionNumber}` : "—"}
                        </span>
                        {s.isExtended && (
                          <span className="rounded bg-orange-100 px-1 text-[9px] font-bold uppercase text-orange-700">
                            Ext
                          </span>
                        )}
                        <span className="text-neutral-500">
                          {fmtDateShort(s.startsAt)}
                        </span>
                      </div>
                      {s.topicOneWord && (
                        <div className="mt-0.5 text-[11px] text-neutral-400">{s.topicOneWord}</div>
                      )}
                    </div>
                    <span
                      className={`flex-shrink-0 text-sm font-bold ${
                        isDone
                          ? "text-emerald-500"
                          : s.status === "canceled"
                          ? "text-red-400"
                          : "text-neutral-200"
                      }`}
                    >
                      {isDone ? "✓" : s.status === "canceled" ? "✕" : "○"}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────
export default function CalendarGridClient({
  days,
  monthLabel,
  appointments,
  holidayDayBanners,
  consultations,
  viewMode = "month",
}: Props) {
  const router = useRouter();

  const [detailTarget, setDetailTarget] = useState<CalendarAppt | null>(null);
  const [completeTarget, setCompleteTarget] = useState<CalendarAppt | null>(null);
  const [consultOpen, setConsultOpen] = useState(false);
  const [consultDefaultDate, setConsultDefaultDate] = useState<string | undefined>();
  const [consultDefaultName, setConsultDefaultName] = useState<string | undefined>();
  const [consultDefaultPhone, setConsultDefaultPhone] = useState<string | undefined>();
  const [consultEditId, setConsultEditId] = useState<number | undefined>();
  const [expandedDayKey, setExpandedDayKey] = useState<string | null>(null);

  function openSessionDetail(a: CalendarAppt) {
    setDetailTarget(a);
  }
  function openConsultationEdit(c: CalendarConsultation) {
    setConsultEditId(c.id);
    setConsultOpen(true);
  }
  function openFollowUpLog(c: CalendarConsultation) {
    setConsultEditId(undefined);
    setConsultDefaultName(c.contactName);
    setConsultDefaultPhone(c.phone ?? undefined);
    setConsultDefaultDate(c.followUpAt ?? new Date().toISOString());
    setConsultOpen(true);
  }

  // Derive view month from the middle of the days array (always in-month)
  const viewMonthStr = days.length > 14 ? days[Math.floor(days.length / 2)].slice(0, 7) : (days[0]?.slice(0, 7) ?? "");
  const todayKey = todayKeyLA();

  // Map appointment ISO → LA calendar date key
  const byDay = useMemo(
    () =>
      appointments.reduce<Record<string, CalendarAppt[]>>((acc, a) => {
        const key = laDateKey(a.startsAt);
        (acc[key] ||= []).push(a);
        return acc;
      }, {}),
    [appointments],
  );

  const consultationsByDay = useMemo(() => {
    const acc: Record<string, CalendarConsultation[]> = {};
    for (const c of consultations) {
      const key = laDateKey(c.occurredAt);
      (acc[key] ||= []).push(c);
    }
    return acc;
  }, [consultations]);

  const followUpsByDay = useMemo(() => {
    const acc: Record<string, CalendarConsultation[]> = {};
    for (const c of consultations) {
      if (!c.followUpAt) continue;
      const key = laDateKey(c.followUpAt);
      (acc[key] ||= []).push(c);
    }
    return acc;
  }, [consultations]);

  return (
    <>
      {/* ── Detail panel + backdrop ── */}
      {detailTarget && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/20"
            onClick={() => setDetailTarget(null)}
          />
          <SessionDetailPanel
            target={detailTarget}
            onClose={() => setDetailTarget(null)}
            onComplete={(a) => setCompleteTarget(a)}
            onRefresh={() => {
              router.refresh();
              setDetailTarget(null);
            }}
          />
        </>
      )}

      {/* ── Grid header ── */}
      <div className="flex items-center justify-between px-1 py-3">
        <span className="text-base font-semibold text-neutral-800">{monthLabel}</span>
        <button
          type="button"
          className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:border-emerald-400 hover:bg-emerald-100"
          onClick={() => {
            setConsultEditId(undefined);
            setConsultDefaultName(undefined);
            setConsultDefaultPhone(undefined);
            setConsultDefaultDate(new Date().toISOString());
            setConsultOpen(true);
          }}
        >
          + New consultation
        </button>
      </div>

      {/* ── Day view ── */}
      {viewMode === "day" && days[0] && (
        <div className="rounded-xl border border-neutral-200 bg-white p-3 shadow-sm">
          <DayAgenda
            sessions={byDay[days[0]] ?? []}
            consultations={consultationsByDay[days[0]] ?? []}
            followUps={followUpsByDay[days[0]] ?? []}
            onSessionClick={openSessionDetail}
            onSessionComplete={(a) => setCompleteTarget(a)}
            onConsultationClick={openConsultationEdit}
            onFollowUpClick={openFollowUpLog}
          />
        </div>
      )}

      {/* ── List view ── */}
      {viewMode === "list" && (
        <div className="space-y-4">
          {days
            .filter((d) => d.slice(0, 7) === viewMonthStr)
            .filter((d) => (byDay[d]?.length ?? 0) + (consultationsByDay[d]?.length ?? 0) + (followUpsByDay[d]?.length ?? 0) > 0)
            .map((d) => (
              <div key={d} className="rounded-xl border border-neutral-200 bg-white p-3 shadow-sm">
                <div className="mb-2 text-xs font-bold uppercase tracking-widest text-neutral-500">
                  {fmtDateLong(fromZonedTime(`${d}T00:00:00`, LA_TZ).toISOString())}
                </div>
                <DayAgenda
                  sessions={byDay[d] ?? []}
                  consultations={consultationsByDay[d] ?? []}
                  followUps={followUpsByDay[d] ?? []}
                  onSessionClick={openSessionDetail}
                  onSessionComplete={(a) => setCompleteTarget(a)}
                  onConsultationClick={openConsultationEdit}
                  onFollowUpClick={openFollowUpLog}
                />
              </div>
            ))}
          {days.filter((d) => d.slice(0, 7) === viewMonthStr).every(
            (d) => (byDay[d]?.length ?? 0) + (consultationsByDay[d]?.length ?? 0) + (followUpsByDay[d]?.length ?? 0) === 0
          ) && <p className="px-1 py-6 text-center text-sm text-neutral-400">Nothing scheduled this month.</p>}
        </div>
      )}

      {/* ── Day-detail modal (expand overflow from a month/week cell) ── */}
      {expandedDayKey && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setExpandedDayKey(null); }}
        >
          <div className="my-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-100 bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-neutral-900">
                {fmtDateLong(fromZonedTime(`${expandedDayKey}T00:00:00`, LA_TZ).toISOString())}
              </h2>
              <button
                onClick={() => setExpandedDayKey(null)}
                aria-label="Close"
                className="flex h-7 w-7 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
              >
                ✕
              </button>
            </div>
            <DayAgenda
              sessions={byDay[expandedDayKey] ?? []}
              consultations={consultationsByDay[expandedDayKey] ?? []}
              followUps={followUpsByDay[expandedDayKey] ?? []}
              onSessionClick={(a) => { setExpandedDayKey(null); openSessionDetail(a); }}
              onSessionComplete={(a) => { setExpandedDayKey(null); setCompleteTarget(a); }}
              onConsultationClick={(c) => { setExpandedDayKey(null); openConsultationEdit(c); }}
              onFollowUpClick={(c) => { setExpandedDayKey(null); openFollowUpLog(c); }}
            />
          </div>
        </div>
      )}

      {/* ── Calendar grid (month/week) ── */}
      {(viewMode === "month" || viewMode === "week") && (
      <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-neutral-200 bg-neutral-100 shadow-sm">
        {/* Day-of-week headers */}
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div
            key={d}
            className="bg-neutral-50 py-2.5 text-center text-[11px] font-bold uppercase tracking-wider text-neutral-500"
          >
            {d}
          </div>
        ))}

        {/* Day cells */}
        {days.map((dayKey) => {
          const items = byDay[dayKey] ?? [];
          const consultsToday = consultationsByDay[dayKey] ?? [];
          const followUpsToday = followUpsByDay[dayKey] ?? [];
          const inMonth = viewMode === "week" ? true : dayKey.slice(0, 7) === viewMonthStr;
          const isToday = dayKey === todayKey;
          const holiday = findHolidayForDay(dayKey, holidayDayBanners);
          const dayNum = parseInt(dayKey.slice(8), 10);

          return (
            <div
              key={dayKey}
              className={`min-h-[9rem] p-2 ${inMonth ? "bg-white" : "bg-neutral-50/70"}`}
            >
              {/* Day number */}
              <div className="mb-1.5 flex items-center justify-between">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-sm font-semibold ${
                    isToday
                      ? "bg-blue-600 text-white"
                      : inMonth
                      ? "text-neutral-700"
                      : "text-neutral-350"
                    }`}
                >
                  {dayNum}
                </span>
                {(items.length > 0 || consultsToday.length > 0) && (
                  <span className="rounded-full bg-neutral-100 px-1.5 py-0.5 text-[9px] font-semibold text-neutral-400">
                    {[
                      items.length > 0 && `${items.length}`,
                      consultsToday.length > 0 && `${consultsToday.length}c`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                )}
              </div>

              {/* Holiday banner */}
              {holiday && (
                <div
                  className="mb-1.5 truncate rounded-md bg-red-500 px-2 py-1 text-[10px] font-bold text-white"
                  title={holiday.title}
                >
                  {holiday.title}
                </div>
              )}

              <div className="space-y-1">
                {/* Session cards */}
                {items.slice(0, 5).map((s) => {
                  const borderCol =
                    s.status === "canceled"
                      ? "border-l-neutral-300"
                      : s.isExtended && s.extendedIsFree
                      ? "border-l-purple-500"
                      : s.isExtended
                      ? "border-l-orange-500"
                      : "border-l-blue-500";

                  const bgCol =
                    s.status === "canceled"
                      ? "bg-neutral-50 opacity-60"
                      : s.isExtended && s.extendedIsFree
                      ? "bg-purple-50"
                      : s.isExtended
                      ? "bg-orange-50"
                      : "bg-blue-50";

                  const textCol =
                    s.status === "canceled"
                      ? "text-neutral-500"
                      : s.isExtended && s.extendedIsFree
                      ? "text-purple-900"
                      : s.isExtended
                      ? "text-orange-900"
                      : "text-blue-900";

                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => openSessionDetail(s)}
                      className={`w-full cursor-pointer rounded-md border-l-[3px] px-2 py-1.5 text-left transition-opacity hover:opacity-80 ${borderCol} ${bgCol} ${textCol}`}
                      title={`${fmtTime(s.startsAt)} · ${s.studentName ?? "—"}${s.sessionNumber != null ? ` · #${s.sessionNumber}` : ""}${s.isExtended ? " · Extended" : ""}${s.onHoliday ? " · Holiday" : ""}`}
                    >
                      <div className="truncate text-[11px] font-semibold leading-tight">
                        {fmtTime(s.startsAt)}{" "}
                        <span className="font-medium opacity-80">{s.studentName ?? "—"}</span>
                        {s.sessionNumber != null && (
                          <span className="opacity-60"> #{s.sessionNumber}</span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1">
                        {s.isExtended && (
                          <span className="rounded bg-white/60 px-1 text-[9px] font-bold uppercase tracking-wide">
                            Ext
                          </span>
                        )}
                        {s.onHoliday && (
                          <span className="rounded bg-red-100 px-1 text-[9px] font-semibold text-red-700">
                            Holiday
                          </span>
                        )}
                        {s.completed && (
                          <span className="text-[10px] font-bold text-emerald-600">✓</span>
                        )}
                        {s.status === "canceled" && (
                          <span className="text-[9px] opacity-70">canceled</span>
                        )}
                      </div>
                      {/* Inline Complete button — Reschedule lives in sidebar */}
                      {new Date(s.startsAt) <= new Date() && s.status !== "canceled" && (
                        <div
                          className="mt-1"
                          onClick={(e) => {
                            e.stopPropagation();
                            setCompleteTarget(s);
                          }}
                        >
                          <span className="inline-block rounded-full border border-emerald-200 bg-white/80 px-1.5 py-0 text-[10px] font-medium text-emerald-700 hover:bg-emerald-50">
                            {s.completed ? "Update" : "Complete"}
                          </span>
                        </div>
                      )}
                    </button>
                  );
                })}

                {items.length > 5 && (
                  <button
                    type="button"
                    onClick={() => setExpandedDayKey(dayKey)}
                    className="block w-full pl-1 text-left text-[10px] font-medium text-neutral-400 hover:text-neutral-600 hover:underline"
                  >
                    +{items.length - 5} more
                  </button>
                )}

                {/* Consultations */}
                {consultsToday.slice(0, 2).map((c) => (
                  <button
                    key={`consult-${c.id}`}
                    type="button"
                    className="w-full rounded-md border border-amber-200 bg-amber-50 px-2 py-1.5 text-left text-[10px] text-amber-900 transition hover:border-amber-300"
                    title={`Consultation · ${fmtTime(c.occurredAt)} · ${c.contactName}${c.summary ? ` · ${c.summary}` : ""}${c.phone ? ` · ${c.phone}` : ""}${c.notes ? `\nNotes: ${c.notes}` : ""}`}
                    onClick={() => openConsultationEdit(c)}
                  >
                    <div className="truncate font-semibold">
                      📋 {fmtTime(c.occurredAt)} <span className="font-medium opacity-80">{c.contactName}</span>
                    </div>
                    {c.phone && <div className="truncate text-[9px] text-amber-600">{c.phone}</div>}
                    {c.notes && <div className="truncate text-[9px] italic text-amber-700">{c.notes}</div>}
                  </button>
                ))}

                {consultsToday.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setExpandedDayKey(dayKey)}
                    className="block w-full pl-1 text-left text-[10px] font-medium text-amber-600 hover:text-amber-800 hover:underline"
                  >
                    +{consultsToday.length - 2} more
                  </button>
                )}

                {/* Follow-ups */}
                {followUpsToday.slice(0, 2).map((c) => {
                  const overdue = new Date(c.followUpAt as string) < new Date();
                  return (
                    <button
                      key={`followup-${c.id}`}
                      type="button"
                      className={`w-full rounded-md border px-2 py-1.5 text-left text-[10px] transition hover:border-amber-400 ${
                        overdue
                          ? "border-red-200 bg-red-50 text-red-800"
                          : "border-amber-300 bg-amber-100 text-amber-900"
                      }`}
                      title={`Follow-up · ${fmtTime(c.followUpAt as string)} · ${c.contactName}${c.phone ? ` · ${c.phone}` : ""}`}
                      onClick={() => openFollowUpLog(c)}
                    >
                      <div className="truncate font-semibold">
                        {overdue ? "⚠ " : "↩ "}{fmtTime(c.followUpAt as string)}{" "}
                        <span className="font-medium opacity-80">{c.contactName}</span>
                      </div>
                    </button>
                  );
                })}

                {followUpsToday.length > 2 && (
                  <button
                    type="button"
                    onClick={() => setExpandedDayKey(dayKey)}
                    className="block w-full pl-1 text-left text-[10px] font-medium text-amber-600 hover:text-amber-800 hover:underline"
                  >
                    +{followUpsToday.length - 2} follow-ups
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* ── Legend ── */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 px-1 text-[11px]">
        {(viewMode === "month" || viewMode === "week") && (
          <>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-1 rounded-sm bg-blue-500" />
              <span className="text-neutral-600">Session</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-1 rounded-sm bg-orange-500" />
              <span className="text-neutral-600">Extended (paid)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-1 rounded-sm bg-purple-500" />
              <span className="text-neutral-600">Extended (free)</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-1 rounded-sm bg-neutral-300" />
              <span className="text-neutral-600">Canceled</span>
            </span>
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-3 w-1 rounded-sm bg-red-500" />
              <span className="text-neutral-600">Holiday</span>
            </span>
          </>
        )}
        <button
          type="button"
          className="ml-auto inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700 hover:border-emerald-400 hover:bg-emerald-100"
          onClick={() => {
            setConsultEditId(undefined);
            setConsultDefaultName(undefined);
            setConsultDefaultPhone(undefined);
            setConsultDefaultDate(new Date().toISOString());
            setConsultOpen(true);
          }}
        >
          + New consultation
        </button>
      </div>

      <NewConsultationModal
        open={consultOpen}
        onClose={() => setConsultOpen(false)}
        defaultContactName={consultDefaultName}
        defaultPhone={consultDefaultPhone}
        defaultOccurredAt={consultDefaultDate}
        consultationId={consultEditId}
      />

      <MarkCompleteModal
        target={
          completeTarget
            ? ({ ...completeTarget, isHoliday: completeTarget.onHoliday } as MarkCompleteTarget)
            : null
        }
        onClose={() => setCompleteTarget(null)}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
