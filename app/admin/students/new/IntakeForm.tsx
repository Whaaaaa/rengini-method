"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import TopNav from "../../parts/TopNav"; // adjust path if needed

type Conflict = {
  week: number;
  startISO: string;
  endISO: string;
  type?: "HOLIDAY" | "APPOINTMENT";
  label?: string;
  holiday?: string | null;
};

function fmtLA(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Los_Angeles",
  }).format(new Date(iso));
}

type ProgramType = "FULL" | "LETTERS" | "CODE_METHOD";

type TimeWindow = "MORNING" | "AFTERNOON" | "EVENING";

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

type Lead = {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  referralSource: string;
  createdAt: string;
};

export default function IntakeForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<null | string>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [pendingPayload, setPendingPayload] = useState<any>(null);
  const [conflictChoices, setConflictChoices] = useState<
    Record<number, "skip" | "force">
  >({});

  // Program + availability state
  const [programType, setProgramType] = useState<ProgramType>("FULL");
  const [startDate, setStartDate] = useState("");
  const [availableTimes, setAvailableTimes] = useState<string[]>([]);
  const [timesLoading, setTimesLoading] = useState(false);
  const [timesErr, setTimesErr] = useState<string | null>(null);

  // time window + preferred time (controlled)
  const [timeWindow, setTimeWindow] = useState<TimeWindow>("MORNING");
  const [preferredTime, setPreferredTime] = useState("");

  // digital/recorded delivery — no scheduling needed
  const [isDigital, setIsDigital] = useState(false);

  // Lead linking
  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState<number | null>(null);
  const [leadQuery, setLeadQuery] = useState("");
  const [leadDropdownOpen, setLeadDropdownOpen] = useState(false);
  const leadComboboxRef = useRef<HTMLDivElement>(null);

  // Controlled parent 1 fields (so a lead selection can auto-fill them)
  const [p1FullName, setP1FullName] = useState("");
  const [p1Email, setP1Email] = useState("");
  const [p1Phone, setP1Phone] = useState("");

  useEffect(() => {
    fetch("/api/leads")
      .then((r) => r.json())
      .then((data: Lead[]) => setLeads(data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (leadComboboxRef.current && !leadComboboxRef.current.contains(e.target as Node)) {
        setLeadDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function applyLead(leadId: number | null) {
    setSelectedLeadId(leadId);
    setLeadDropdownOpen(false);
    if (leadId === null) {
      setLeadQuery("");
      setP1FullName("");
      setP1Email("");
      setP1Phone("");
      return;
    }
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;
    setLeadQuery("");
    setP1FullName(lead.name);
    setP1Email(lead.email);
    setP1Phone(lead.phone ?? "");
  }

  const visibleTimes = availableTimes.filter((t) => inWindow(t, timeWindow));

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
      setPreferredTime(""); // reset selection whenever date changes
    } catch (e: any) {
      console.error(e);
      setTimesErr(e?.message || "Failed to load times");
      setAvailableTimes([]);
      setPreferredTime("");
    } finally {
      setTimesLoading(false);
    }
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setErr(null);

    const fd = new FormData(e.currentTarget);
    const startDateFromForm = String(fd.get("startDate") || "");

    const weekdayFromStart = startDateFromForm
      ? new Date(startDateFromForm + "T00:00:00").getUTCDay()
      : 1;

const studentFullName = String(fd.get("student_fullName") || "");

const parent1 = {
  fullName: p1FullName || String(fd.get("p1_fullName") || ""),
  email: p1Email || String(fd.get("p1_email") || ""),
  phone: p1Phone || String(fd.get("p1_phone") || ""),
  relation: String(fd.get("p1_relation") || "GUARDIAN"),
};

const payload = {
  parent1,

  parent2: fd.get("p2_email")
    ? {
        fullName: String(fd.get("p2_fullName") || ""),
        email: String(fd.get("p2_email") || ""),
        phone: String(fd.get("p2_phone") || ""),
        relation: String(fd.get("p2_relation") || "GUARDIAN"),
      }
    : undefined,

  student: { fullName: studentFullName },

  leadId: selectedLeadId ?? undefined,

  programType,
  classType: "LEVEL1" as const,

  startDate: startDateFromForm,
  preferredWeekday: weekdayFromStart,
  preferredTime: preferredTime,
  durationMins: 10,
  isDigital,
};

    try {
      // Digital enrollments skip scheduling entirely
      if (isDigital) {
        const res = await fetch("/api/intake", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const j = await res.json();
        if (!res.ok || !j.ok) throw new Error(j?.error || "Failed");
        router.push(`/admin/students/${j.studentId}`);
        return;
      }

      // 1) Preview to detect holidays AND appointment conflicts
      const pv = await fetch("/api/schedule/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          startDate: payload.startDate,
          classType: payload.classType,
          preferredWeekday: payload.preferredWeekday,
          preferredTime: payload.preferredTime,
          durationMins: payload.durationMins,
        }),
      }).then((r) => r.json());

      if (!pv.ok) throw new Error("Preview failed");

      if (pv.conflicts?.length) {
        const conflictList: Conflict[] = pv.conflicts;
        const initialChoices: Record<number, "skip" | "force"> = {};
        for (const c of conflictList) initialChoices[c.week] = "skip";

        setConflicts(conflictList);
        setConflictChoices(initialChoices);
        setPendingPayload(payload);
        setModalOpen(true);
      } else {
        // 2) No conflicts → create immediately
        const res = await fetch("/api/intake", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
        });
        const j = await res.json();
        if (!res.ok || !j.ok) throw new Error(j?.error || "Failed");
        router.push(`/admin/students/${j.studentId}`);
      }
    } catch (e: any) {
      setErr(e?.message || "Failed to save");
    } finally {
      setLoading(false);
    }
  }

  async function confirmApplyChoices() {
    if (!pendingPayload) return;
    setLoading(true);
    try {
      const skipWeeks: number[] = [];
      const forceWeeks: number[] = [];

      for (const c of conflicts) {
        const choice = conflictChoices[c.week] ?? "skip";
        if (choice === "skip") skipWeeks.push(c.week);
        else forceWeeks.push(c.week);
      }

      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...pendingPayload, skipWeeks, forceWeeks }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j?.error || "Failed");
      router.push(`/admin/students/${j.studentId}`);
    } catch (e: any) {
      setErr(e?.message || "Failed to save");
    } finally {
      setLoading(false);
    }
  }

  const inputBase =
    "w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500 placeholder:text-neutral-400";
  const sectionCard =
    "rounded-2xl border border-emerald-50 bg-white/80 p-4 shadow-sm backdrop-blur";

  return (
    <main className="min-h-screen bg-gradient-to-br from-sky-50 via-emerald-50 to-white px-4 py-8 text-neutral-900">
      <div className="mx-auto w-full max-w-3xl">
        <TopNav />

        <header className="mb-6">
          <h1 className="mt-3 text-3xl font-semibold tracking-tight text-neutral-900">
            New Student Intake
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Choose a program, capture family details, and auto-schedule weekly
            Hebrew reading sessions.
          </p>
        </header>

        <form onSubmit={onSubmit} className="space-y-6">
          {/* Lead link (optional) */}
          {leads.length > 0 && (() => {
            const selectedLead = leads.find((l) => l.id === selectedLeadId) ?? null;
            const q = leadQuery.toLowerCase();
            const filtered = q
              ? leads.filter(
                  (l) =>
                    l.name.toLowerCase().includes(q) ||
                    l.email.toLowerCase().includes(q) ||
                    (l.phone ?? "").includes(q),
                )
              : leads;

            return (
              <section className={sectionCard + " relative z-10"}>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-neutral-900">
                    Link to lead
                  </h2>
                  <span className="text-xs text-neutral-400">Optional</span>
                </div>

                {/* Selected chip */}
                {selectedLead ? (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-emerald-900 truncate">
                        {selectedLead.name}
                      </p>
                      <p className="text-xs text-emerald-700 truncate">
                        {selectedLead.email}
                        {selectedLead.phone ? ` · ${selectedLead.phone}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => applyLead(null)}
                      className="shrink-0 rounded-full p-1 text-emerald-600 hover:bg-emerald-100"
                      aria-label="Clear lead"
                    >
                      <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
                      </svg>
                    </button>
                  </div>
                ) : (
                  <div className="relative" ref={leadComboboxRef}>
                    <div className="relative">
                      <svg
                        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                      >
                        <path
                          fillRule="evenodd"
                          d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                          clipRule="evenodd"
                        />
                      </svg>
                      <input
                        type="text"
                        placeholder="Search leads by name, email, or phone…"
                        className={inputBase + " pl-9"}
                        value={leadQuery}
                        onChange={(e) => {
                          setLeadQuery(e.target.value);
                          setLeadDropdownOpen(true);
                        }}
                        onFocus={() => setLeadDropdownOpen(true)}
                      />
                    </div>

                    {leadDropdownOpen && (
                      <ul className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-xl border border-neutral-200 bg-white py-1 shadow-lg">
                        {filtered.length === 0 ? (
                          <li className="px-3 py-2 text-sm text-neutral-400">
                            No leads match "{leadQuery}"
                          </li>
                        ) : (
                          filtered.map((l) => (
                            <li key={l.id}>
                              <button
                                type="button"
                                className="flex w-full flex-col items-start px-3 py-2 text-left hover:bg-emerald-50 focus:bg-emerald-50 focus:outline-none"
                                onClick={() => applyLead(l.id)}
                              >
                                <span className="text-sm font-medium text-neutral-900">
                                  {l.name}
                                </span>
                                <span className="text-xs text-neutral-500">
                                  {l.email}
                                  {l.phone ? ` · ${l.phone}` : ""}
                                </span>
                              </button>
                            </li>
                          ))
                        )}
                      </ul>
                    )}
                  </div>
                )}

                {selectedLead && (
                  <p className="mt-2 text-xs text-emerald-700">
                    Parent 1 fields pre-filled from lead. You can edit them below.
                  </p>
                )}
              </section>
            );
          })()}

          {/* Program selection */}
          <section className={sectionCard}>
            <h2 className="mb-3 text-base font-semibold text-neutral-900">
              Program
            </h2>
            <div className="space-y-2 text-sm">
              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 shadow-sm hover:border-emerald-300">
                <input
                  type="radio"
                  name="programType"
                  value="FULL"
                  checked={programType === "FULL"}
                  onChange={() => setProgramType("FULL")}
                  className="mt-1"
                />
                <div>
                  <div className="font-medium text-neutral-900">
                    Full Program: Level 1 &amp; Level 2
                  </div>
                  <div className="text-xs text-neutral-600">
                    Level 1 (10 weeks) followed by Level 2 (4 weeks) – 14
                    sessions total.
                    <p className="mt-1 text-xs text-neutral-600">
                      The first session is 30 minutes. After that, weekly
                      sessions are 10 minutes at the same time.
                    </p>
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 shadow-sm hover:border-emerald-300">
                <input
                  type="radio"
                  name="programType"
                  value="LETTERS"
                  checked={programType === "LETTERS"}
                  onChange={() => setProgramType("LETTERS")}
                  className="mt-1"
                />
                <div>
                  <div className="font-medium text-neutral-900">
                    Just Letters (4 weeks)
                  </div>
                  <div className="text-xs text-neutral-600">
                    Short program focused on learning the Alef-Beis – 4 sessions
                    total.
                  </div>
                </div>
              </label>

              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 shadow-sm hover:border-emerald-300">
                <input
                  type="radio"
                  name="programType"
                  value="CODE_METHOD"
                  checked={programType === "CODE_METHOD"}
                  onChange={() => setProgramType("CODE_METHOD")}
                  className="mt-1"
                />
                <div>
                  <div className="font-medium text-neutral-900">
                    Code Method{" "}
                    <span className="text-xs font-normal text-neutral-500">($580)</span>
                  </div>
                  <div className="text-xs text-neutral-600">
                    Structured code-based reading program – 4 sessions total.
                  </div>
                </div>
              </label>
            </div>
          </section>

{/* Parent 1 */}
{(
  <section className={sectionCard}>
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-base font-semibold text-neutral-900">
        Parent / Guardian 1
      </h2>
      <span className="text-xs text-emerald-600">Required</span>
    </div>
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Full name
        </label>
        <input
          name="p1_fullName"
          placeholder="e.g. Sara Cohen"
          className={inputBase}
          required
          value={p1FullName}
          onChange={(e) => setP1FullName(e.target.value)}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Email
        </label>
        <input
          name="p1_email"
          type="email"
          placeholder="name@example.com"
          className={inputBase}
          required
          value={p1Email}
          onChange={(e) => setP1Email(e.target.value)}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Phone (optional)
        </label>
        <input
          name="p1_phone"
          placeholder="(optional)"
          className={inputBase}
          value={p1Phone}
          onChange={(e) => setP1Phone(e.target.value)}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Relation
        </label>
        <select name="p1_relation" className={inputBase} defaultValue="GUARDIAN">
          <option value="MOTHER">Mother</option>
          <option value="FATHER">Father</option>
          <option value="GUARDIAN">Guardian</option>
          <option value="OTHER">Other</option>
        </select>
      </div>
    </div>
  </section>
)}

{/* Parent 2 */}
{(
  <section className={sectionCard}>
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 className="text-base font-semibold text-neutral-900">
        Parent / Guardian 2 (optional)
      </h2>
      <span className="text-xs text-neutral-400">Optional</span>
    </div>
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Full name
        </label>
        <input name="p2_fullName" placeholder="Full name" className={inputBase} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Email
        </label>
        <input name="p2_email" type="email" placeholder="Email" className={inputBase} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Phone (optional)
        </label>
        <input name="p2_phone" placeholder="Phone" className={inputBase} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">
          Relation
        </label>
        <select name="p2_relation" className={inputBase} defaultValue="">
          <option value="">— Select relation —</option>
          <option value="MOTHER">Mother</option>
          <option value="FATHER">Father</option>
          <option value="GUARDIAN">Guardian</option>
          <option value="OTHER">Other</option>
        </select>
      </div>
    </div>
  </section>
)}

          {/* Student + Schedule */}
          <section className={sectionCard}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-neutral-900">
                Student &amp; Schedule
              </h2>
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
                <span className="font-medium text-neutral-700">Recorded / digital classes</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-600">
                  Student full name
                </label>
                <input
                  name="student_fullName"
                  placeholder="e.g. Rivka Cohen"
                  className={inputBase}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-neutral-600">
                  Start date
                </label>
                <input
                  name="startDate"
                  type="date"
                  className={inputBase}
                  required
                  value={startDate}
                  onChange={(e) => {
                    const value = e.target.value;
                    setStartDate(value);
                    loadAvailableTimes(value);
                  }}
                />
              </div>

              {/* Time window + time selection (hidden for digital enrollments) */}
              {!isDigital && (
              <div className="md:col-span-2">
                <label className="mb-1 block text-xs font-medium text-neutral-600">
                  Time window
                </label>

                <div className="mb-2 flex flex-wrap gap-2 text-sm">
                  <label className="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 shadow-sm hover:border-emerald-300">
                    <input
                      type="radio"
                      name="timeWindow"
                      value="MORNING"
                      checked={timeWindow === "MORNING"}
                      onChange={() => {
                        setTimeWindow("MORNING");
                        setPreferredTime("");
                      }}
                    />
                    <span>Morning (09:30–12:45)</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 shadow-sm hover:border-emerald-300">
                    <input
                      type="radio"
                      name="timeWindow"
                      value="AFTERNOON"
                      checked={timeWindow === "AFTERNOON"}
                      onChange={() => {
                        setTimeWindow("AFTERNOON");
                        setPreferredTime("");
                      }}
                    />
                    <span>Afternoon (13:00–18:45)</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 rounded-full border border-neutral-200 bg-white px-3 py-2 shadow-sm hover:border-emerald-300">
                    <input
                      type="radio"
                      name="timeWindow"
                      value="EVENING"
                      checked={timeWindow === "EVENING"}
                      onChange={() => {
                        setTimeWindow("EVENING");
                        setPreferredTime("");
                      }}
                    />
                    <span>Evening (19:00–22:00)</span>
                  </label>
                </div>

                <label className="mb-1 block text-xs font-medium text-neutral-600">
                  Preferred time (America/Los_Angeles)
                </label>
                <select
                  name="preferredTime"
                  className={inputBase}
                  required
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value)}
                  disabled={!startDate || timesLoading || visibleTimes.length === 0}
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

                <p className="mt-1 text-[11px] text-neutral-500">
                  Select the preferred time for weekly sessions.
                </p>
                {timesErr && (
                  <p className="mt-1 text-[11px] text-red-600">{timesErr}</p>
                )}
              </div>
              )}
            </div>

            {isDigital ? (
              <p className="mt-3 text-xs leading-relaxed text-neutral-600">
                Recorded / digital delivery — no live sessions will be scheduled.
                Invoices for this student will not include class times.
              </p>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-neutral-600">
                We’ll schedule one 30-minute first session, then weekly 10-minute
                sessions at the same time. If a week falls on a Jewish holiday or
                conflicts with another session, you&apos;ll be prompted to skip or
                book it anyway, and the program will extend so you still get the
                full number of lessons.
              </p>
            )}
          </section>

          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-neutral-500">
              {isDigital
                ? "Digital enrollment — no calendar sessions will be created."
                : "Once saved, all sessions will appear on the calendar automatically."}
            </p>
            <button
              disabled={loading}
              className="inline-flex items-center rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? "Saving…" : isDigital ? "Save (Digital)" : "Save & Auto-Schedule"}
            </button>
          </div>

          {err && (
            <div className="mt-3 flex items-start gap-2 rounded-2xl border border-red-100 bg-red-50/80 px-3 py-2 text-sm text-red-900">
              <span className="mt-0.5 text-lg">⚠️</span>
              <p>{err}</p>
            </div>
          )}
        </form>

        {/* Conflicts modal */}
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
            <div className="my-auto max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-neutral-100 bg-white p-5 shadow-2xl">
              <h3 className="mb-2 text-lg font-semibold text-neutral-900">
                Schedule conflicts detected
              </h3>
              <p className="mb-3 text-sm text-neutral-700">
                Some of the planned sessions fall during Jewish holidays or
                overlap with existing sessions. For each week, choose whether to
                skip it (and extend the program) or book it anyway.
              </p>

              <div className="max-h-60 overflow-auto rounded-xl border border-neutral-100 bg-neutral-50/70">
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

                      <div className="flex flex-col items-end gap-1 text-xs">
                        <span className="text-[11px] text-neutral-500">
                          How should this week be handled?
                        </span>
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
                          <option value="force">Book anyway at this time</option>
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 text-sm">
                <button
                  className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-neutral-700 shadow-sm hover:border-neutral-300"
                  onClick={() => {
                    setModalOpen(false);
                    setPendingPayload(null);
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
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
