"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type Conflict = {
  week: number;
  startISO: string;
  endISO: string;
  type?: "HOLIDAY" | "APPOINTMENT";
  label?: string;
  holiday?: string | null;
};

type ProgramType = "FULL" | "LETTERS" | "CODE_METHOD";
type Level = "LEVEL1" | "LEVEL2";
type TimeWindow = "MORNING" | "AFTERNOON" | "EVENING";

function fmtLA(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Los_Angeles",
  }).format(new Date(iso));
}

function toMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

function inWindow(t: string, w: TimeWindow) {
  const m = toMinutes(t);
  if (w === "MORNING") return m >= toMinutes("09:30") && m <= toMinutes("12:45");
  if (w === "AFTERNOON") return m >= toMinutes("13:00") && m <= toMinutes("18:45");
  return m >= toMinutes("19:00") && m <= toMinutes("22:00");
}

const inputBase =
  "w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500";

export default function EnrollAgainButton({
  studentId,
}: {
  studentId: number;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [programType, setProgramType] = useState<ProgramType>("FULL");
  const [classType, setClassType] = useState<Level>("LEVEL1");
  const [startDate, setStartDate] = useState("");
  const [isDigital, setIsDigital] = useState(false);

  const [timeWindow, setTimeWindow] = useState<TimeWindow>("MORNING");
  const [preferredTime, setPreferredTime] = useState("");
  const [availableTimes, setAvailableTimes] = useState<string[]>([]);
  const [timesLoading, setTimesLoading] = useState(false);
  const [timesErr, setTimesErr] = useState<string | null>(null);

  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [conflictChoices, setConflictChoices] = useState<
    Record<number, "skip" | "force">
  >({});

  const visibleTimes = availableTimes.filter((t) => inWindow(t, timeWindow));

  function reset() {
    setProgramType("FULL");
    setClassType("LEVEL1");
    setStartDate("");
    setIsDigital(false);
    setTimeWindow("MORNING");
    setPreferredTime("");
    setAvailableTimes([]);
    setTimesErr(null);
    setConflicts([]);
    setConflictChoices({});
    setErr(null);
  }

  function handleClose() {
    if (loading) return;
    setOpen(false);
    reset();
  }

  async function loadAvailableTimes(date: string) {
    if (!date) {
      setAvailableTimes([]);
      setPreferredTime("");
      return;
    }
    setTimesLoading(true);
    setTimesErr(null);
    try {
      const res = await fetch(`/api/availability?date=${date}`);
      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j?.error || "Failed to load times");
      setAvailableTimes(j.times || []);
      setPreferredTime("");
    } catch (e: any) {
      setTimesErr(e?.message || "Failed to load times");
      setAvailableTimes([]);
      setPreferredTime("");
    } finally {
      setTimesLoading(false);
    }
  }

  async function submitEnrollment(skipWeeks: number[], forceWeeks: number[]) {
    const res = await fetch(`/api/students/${studentId}/enroll`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        startDate,
        classType,
        preferredTime,
        programType,
        isDigital,
        skipWeeks,
        forceWeeks,
      }),
    });
    const j = await res.json();
    if (!res.ok || !j.ok) throw new Error(j?.error || "Failed to enroll student");
    handleClose();
    router.refresh();
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setErr(null);

    try {
      if (isDigital) {
        await submitEnrollment([], []);
        return;
      }

      const weekdayFromStart = startDate
        ? new Date(startDate + "T00:00:00").getUTCDay()
        : 1;

      const pv = await fetch("/api/schedule/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startDate,
          classType,
          preferredWeekday: weekdayFromStart,
          preferredTime,
          durationMins: 10,
        }),
      }).then((r) => r.json());

      if (!pv.ok) throw new Error("Preview failed");

      if (pv.conflicts?.length) {
        const conflictList: Conflict[] = pv.conflicts;
        const initialChoices: Record<number, "skip" | "force"> = {};
        for (const c of conflictList) initialChoices[c.week] = "skip";
        setConflicts(conflictList);
        setConflictChoices(initialChoices);
      } else {
        await submitEnrollment([], []);
      }
    } catch (e: any) {
      setErr(e?.message || "Failed to enroll student");
    } finally {
      setLoading(false);
    }
  }

  async function confirmApplyChoices() {
    setLoading(true);
    setErr(null);
    try {
      const skipWeeks: number[] = [];
      const forceWeeks: number[] = [];
      for (const c of conflicts) {
        const choice = conflictChoices[c.week] ?? "skip";
        if (choice === "skip") skipWeeks.push(c.week);
        else forceWeeks.push(c.week);
      }
      await submitEnrollment(skipWeeks, forceWeeks);
    } catch (e: any) {
      setErr(e?.message || "Failed to enroll student");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-xl border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
      >
        Enroll again
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div className="my-auto max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            {conflicts.length === 0 ? (
              <>
                <h2 className="text-base font-bold text-neutral-900">
                  Start a new enrollment
                </h2>
                <p className="mt-1 text-xs text-neutral-500">
                  Adds another program period for this student without
                  creating a duplicate student record.
                </p>

                <form onSubmit={onSubmit} className="mt-4 space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-neutral-600">
                      Program
                    </label>
                    <select
                      className={inputBase}
                      value={programType}
                      onChange={(e) =>
                        setProgramType(e.target.value as ProgramType)
                      }
                    >
                      <option value="FULL">Full Program: Level 1 &amp; 2</option>
                      <option value="LETTERS">Just Letters (4 weeks)</option>
                      <option value="CODE_METHOD">Code Method</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-neutral-600">
                      Starting level
                    </label>
                    <select
                      className={inputBase}
                      value={classType}
                      onChange={(e) => setClassType(e.target.value as Level)}
                    >
                      <option value="LEVEL1">Level 1</option>
                      <option value="LEVEL2">Level 2</option>
                    </select>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs shadow-sm hover:border-emerald-300">
                    <input
                      type="checkbox"
                      checked={isDigital}
                      onChange={(e) => {
                        setIsDigital(e.target.checked);
                        if (e.target.checked) {
                          setPreferredTime("");
                          setAvailableTimes([]);
                        }
                      }}
                      className="accent-emerald-600"
                    />
                    <span className="font-medium text-neutral-700">
                      Recorded / digital classes
                    </span>
                  </label>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-neutral-600">
                      Start date
                    </label>
                    <input
                      type="date"
                      required
                      className={inputBase}
                      value={startDate}
                      onChange={(e) => {
                        setStartDate(e.target.value);
                        loadAvailableTimes(e.target.value);
                      }}
                    />
                  </div>

                  {!isDigital && (
                    <div>
                      <label className="mb-1 block text-xs font-medium text-neutral-600">
                        Time window
                      </label>
                      <div className="mb-2 flex flex-wrap gap-2 text-sm">
                        {(["MORNING", "AFTERNOON", "EVENING"] as TimeWindow[]).map(
                          (w) => (
                            <label
                              key={w}
                              className="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-1.5 shadow-sm hover:border-emerald-300"
                            >
                              <input
                                type="radio"
                                name="timeWindow"
                                checked={timeWindow === w}
                                onChange={() => {
                                  setTimeWindow(w);
                                  setPreferredTime("");
                                }}
                              />
                              <span className="text-xs">
                                {w === "MORNING"
                                  ? "Morning"
                                  : w === "AFTERNOON"
                                  ? "Afternoon"
                                  : "Evening"}
                              </span>
                            </label>
                          ),
                        )}
                      </div>

                      <select
                        required
                        className={inputBase}
                        value={preferredTime}
                        onChange={(e) => setPreferredTime(e.target.value)}
                        disabled={
                          !startDate || timesLoading || visibleTimes.length === 0
                        }
                      >
                        <option value="" disabled>
                          {timesLoading
                            ? "Loading times…"
                            : !startDate
                            ? "Select a date first"
                            : visibleTimes.length === 0
                            ? "No times available in this window"
                            : "Select a time"}
                        </option>
                        {visibleTimes.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                      {timesErr && (
                        <p className="mt-1 text-[11px] text-red-600">
                          {timesErr}
                        </p>
                      )}
                    </div>
                  )}

                  {err && (
                    <div className="flex items-start gap-2 rounded-2xl border border-red-100 bg-red-50/80 px-3 py-2 text-sm text-red-900">
                      <span className="mt-0.5 text-lg">⚠️</span>
                      <p>{err}</p>
                    </div>
                  )}

                  <div className="mt-5 flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={handleClose}
                      disabled={loading}
                      className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {loading ? "Saving…" : "Save & Auto-Schedule"}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <>
                <h2 className="text-base font-bold text-neutral-900">
                  Schedule conflicts detected
                </h2>
                <p className="mt-2 text-sm text-neutral-700">
                  Some of the planned sessions fall during Jewish holidays or
                  overlap with existing sessions. For each week, choose
                  whether to skip it (and extend the program) or book it
                  anyway.
                </p>

                <div className="mt-3 max-h-60 overflow-auto rounded-xl border border-neutral-100 bg-neutral-50/70">
                  {conflicts.map((c) => {
                    const label =
                      c.label ??
                      c.holiday ??
                      (c.type === "APPOINTMENT"
                        ? "Time conflict with another session"
                        : "Holiday");
                    const choice = conflictChoices[c.week] ?? "skip";
                    const badgeClasses =
                      c.type === "APPOINTMENT"
                        ? "bg-amber-50 text-amber-700 ring-amber-100"
                        : "bg-red-50 text-red-700 ring-red-100";

                    return (
                      <div
                        key={c.week}
                        className="flex items-center justify-between gap-3 border-b border-neutral-100 px-3 py-2 text-sm"
                      >
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
                            Week {c.week}
                          </div>
                          <div className="text-xs text-neutral-700">
                            {fmtLA(c.startISO)} – {fmtLA(c.endISO)}
                          </div>
                          <div className="mt-1">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${badgeClasses}`}
                            >
                              {label}
                            </span>
                          </div>
                        </div>

                        <select
                          className="rounded-full border border-neutral-200 bg-white px-2 py-1 text-[11px] shadow-sm focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-300"
                          value={choice}
                          onChange={(e) =>
                            setConflictChoices((prev) => ({
                              ...prev,
                              [c.week]:
                                e.target.value === "force" ? "force" : "skip",
                            }))
                          }
                        >
                          <option value="skip">Skip this week</option>
                          <option value="force">Book anyway</option>
                        </select>
                      </div>
                    );
                  })}
                </div>

                {err && (
                  <div className="mt-3 flex items-start gap-2 rounded-2xl border border-red-100 bg-red-50/80 px-3 py-2 text-sm text-red-900">
                    <span className="mt-0.5 text-lg">⚠️</span>
                    <p>{err}</p>
                  </div>
                )}

                <div className="mt-4 flex items-center justify-end gap-2 text-sm">
                  <button
                    className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-neutral-700 shadow-sm hover:border-neutral-300"
                    onClick={() => {
                      setConflicts([]);
                      setConflictChoices({});
                    }}
                    disabled={loading}
                  >
                    Go back
                  </button>
                  <button
                    className="rounded-full bg-emerald-600 px-4 py-1.5 font-medium text-white shadow-sm hover:bg-emerald-700 disabled:opacity-70"
                    onClick={confirmApplyChoices}
                    disabled={loading}
                  >
                    {loading ? "Saving…" : "Apply choices & Save"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
