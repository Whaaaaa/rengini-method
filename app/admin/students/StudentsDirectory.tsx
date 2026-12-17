"use client";

import { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";

type EnrollmentSummary = {
  enrollmentId: number;
  programType: string;
  level: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
};

export type StudentSummary = {
  studentId: number;
  studentName: string;
  studentCreatedAt: string;
  parentName: string;
  parentEmail: string;
  parentPhone: string | null;
  enrollments: EnrollmentSummary[];
};

const PROGRAM_LABELS: Record<string, string> = {
  FULL: "Full Program",
  LETTERS: "Just Letters",
  CODE_METHOD: "Code Method",
};

const LEVEL_LABELS: Record<string, string> = {
  LEVEL1: "Level 1",
  LEVEL2: "Level 2",
};

type ProgramFilter = "ALL" | "FULL" | "LETTERS" | "CODE_METHOD";
type StatusFilter = "ALL" | "ACTIVE" | "INACTIVE";

export default function StudentsDirectory({ students }: { students: StudentSummary[] }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [programFilter, setProgramFilter] = useState<ProgramFilter>("ALL");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [confirmingBulk, setConfirmingBulk] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [bulkError, setBulkError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return students.filter((student) => {
      if (query.trim()) {
        const q = query.toLowerCase();
        const matches =
          student.studentName.toLowerCase().includes(q) ||
          student.parentName.toLowerCase().includes(q) ||
          student.parentEmail.toLowerCase().includes(q) ||
          (student.parentPhone ?? "").toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (programFilter !== "ALL") {
        if (!student.enrollments.some((e) => e.programType === programFilter)) return false;
      }

      if (statusFilter === "ACTIVE") {
        if (!student.enrollments.some((e) => e.isActive)) return false;
      } else if (statusFilter === "INACTIVE") {
        if (student.enrollments.length === 0) return false;
        if (student.enrollments.some((e) => e.isActive)) return false;
      }

      return true;
    });
  }, [students, query, programFilter, statusFilter]);

  const eligibleVisibleIds = useMemo(
    () =>
      filtered
        .filter((s) => s.enrollments.some((e) => e.isActive))
        .map((s) => s.studentId),
    [filtered],
  );
  const allVisibleSelected =
    eligibleVisibleIds.length > 0 &&
    eligibleVisibleIds.every((id) => selectedIds.has(id));

  function toggleSelected(studentId: number) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  }

  function toggleSelectAllVisible() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        eligibleVisibleIds.forEach((id) => next.delete(id));
      } else {
        eligibleVisibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  }

  function handleBulkComplete() {
    setBulkError(null);
    startTransition(async () => {
      const res = await fetch("/api/students/complete-program", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ studentIds: [...selectedIds] }),
      });
      const j = await res.json().catch(() => null);
      if (res.ok && j?.ok) {
        setConfirmingBulk(false);
        setSelectedIds(new Set());
        router.refresh();
      } else {
        setBulkError(j?.error || "Failed to mark students complete. Please try again.");
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Search + filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="Search by student name, parent, or email…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 rounded-xl px-4 py-2.5 text-sm font-medium outline-none focus:ring-2 focus:ring-blue-300"
          style={{
            background: "#fff",
            border: "1.5px solid var(--border)",
            color: "var(--brand-navy)",
          }}
        />

        <select
          value={programFilter}
          onChange={(e) => setProgramFilter(e.target.value as ProgramFilter)}
          className="rounded-xl px-4 py-2.5 text-sm font-medium cursor-pointer"
          style={{
            background: "#fff",
            border: "1.5px solid var(--border)",
            color: "var(--brand-navy)",
          }}
        >
          <option value="ALL">All Programs</option>
          <option value="FULL">Full Program</option>
          <option value="LETTERS">Just Letters</option>
          <option value="CODE_METHOD">Code Method</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
          className="rounded-xl px-4 py-2.5 text-sm font-medium cursor-pointer"
          style={{
            background: "#fff",
            border: "1.5px solid var(--border)",
            color: "var(--brand-navy)",
          }}
        >
          <option value="ALL">All Students</option>
          <option value="ACTIVE">Active only</option>
          <option value="INACTIVE">Inactive only</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium" style={{ color: "var(--muted)" }}>
          {filtered.length} student{filtered.length !== 1 ? "s" : ""} found
        </p>

        {selectedIds.size > 0 && (
          <div
            className="flex items-center gap-3 rounded-xl px-4 py-2 text-sm font-medium"
            style={{ background: "#ecfdf5", border: "1.5px solid #a7f3d0", color: "#065f46" }}
          >
            <span>{selectedIds.size} selected</span>
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-xs font-semibold underline underline-offset-2 hover:opacity-80"
            >
              Clear
            </button>
            <button
              onClick={() => setConfirmingBulk(true)}
              className="rounded-full px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
              style={{ background: "#059669" }}
            >
              Mark complete
            </button>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div
          className="rounded-2xl p-12 text-center shadow-sm"
          style={{ background: "#fff", border: "1.5px solid var(--border)" }}
        >
          <p className="font-semibold" style={{ color: "var(--muted)" }}>
            No students match your search.
          </p>
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden shadow-sm" style={{ border: "1.5px solid var(--border)" }}>
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: "var(--brand-navy)", color: "#fff" }}>
                <th className="w-10 px-4 py-3">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    disabled={eligibleVisibleIds.length === 0}
                    title="Select all students with an active enrollment"
                    className="h-4 w-4 cursor-pointer accent-emerald-500 disabled:cursor-not-allowed"
                  />
                </th>
                <th className="px-4 py-3 text-left font-bold text-xs uppercase tracking-wider">
                  Student
                </th>
                <th className="px-4 py-3 text-left font-bold text-xs uppercase tracking-wider hidden sm:table-cell">
                  Parent / Guardian
                </th>
                <th className="px-4 py-3 text-left font-bold text-xs uppercase tracking-wider hidden md:table-cell">
                  Programs
                </th>
                <th className="px-4 py-3 text-left font-bold text-xs uppercase tracking-wider hidden lg:table-cell">
                  Enrolled
                </th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((student, i) => {
                const active = student.enrollments.filter((e) => e.isActive);
                const hasActive = active.length > 0;

                return (
                  <tr
                    key={student.studentId}
                    style={{
                      background: i % 2 === 0 ? "#fff" : "#f8fafc",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    {/* Select for bulk actions */}
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(student.studentId)}
                        onChange={() => toggleSelected(student.studentId)}
                        disabled={!hasActive}
                        title={hasActive ? undefined : "No active enrollment"}
                        className="h-4 w-4 cursor-pointer accent-emerald-500 disabled:cursor-not-allowed"
                      />
                    </td>

                    {/* Student name + status badge */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="flex-shrink-0 h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                          style={{ background: "var(--brand-navy)" }}
                        >
                          {student.studentName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <Link
                            href={`/admin/students/${student.studentId}`}
                            className="font-semibold hover:underline"
                            style={{ color: "var(--brand-navy)" }}
                          >
                            {student.studentName}
                          </Link>
                          <span
                            className="ml-2 rounded-full px-1.5 py-0.5 text-xs font-semibold"
                            style={
                              hasActive
                                ? { background: "#d1fae5", color: "#065f46" }
                                : { background: "#f3f4f6", color: "#6b7280" }
                            }
                          >
                            {hasActive ? "Active" : "Inactive"}
                          </span>
                          {/* Parent name shown on mobile */}
                          <div className="sm:hidden mt-0.5 text-xs" style={{ color: "var(--muted)" }}>
                            {student.parentName}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Parent info */}
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <div className="font-medium" style={{ color: "var(--brand-navy)" }}>
                        {student.parentName}
                      </div>
                      <a
                        href={`mailto:${student.parentEmail}`}
                        className="text-xs hover:underline"
                        style={{ color: "var(--primary)" }}
                      >
                        {student.parentEmail}
                      </a>
                      {student.parentPhone && (
                        <div className="text-xs" style={{ color: "var(--muted)" }}>
                          {student.parentPhone}
                        </div>
                      )}
                    </td>

                    {/* Programs */}
                    <td className="px-4 py-3 hidden md:table-cell">
                      {student.enrollments.length === 0 ? (
                        <span className="text-xs" style={{ color: "var(--muted)" }}>
                          No programs
                        </span>
                      ) : (
                        <div className="flex flex-wrap gap-1">
                          {student.enrollments.map((e) => (
                            <span
                              key={e.enrollmentId}
                              className="rounded-full px-2 py-0.5 text-xs font-semibold"
                              style={
                                e.isActive
                                  ? { background: "#dbeafe", color: "#1d4ed8" }
                                  : { background: "#f3f4f6", color: "#6b7280" }
                              }
                            >
                              {PROGRAM_LABELS[e.programType] ?? e.programType}
                              {" · "}
                              {LEVEL_LABELS[e.level] ?? e.level}
                            </span>
                          ))}
                        </div>
                      )}
                    </td>

                    {/* Enrolled date */}
                    <td
                      className="px-4 py-3 hidden lg:table-cell whitespace-nowrap text-xs font-medium"
                      style={{ color: "var(--muted)" }}
                    >
                      {format(new Date(student.studentCreatedAt), "MMM d, yyyy")}
                    </td>

                    {/* Link */}
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/admin/students/${student.studentId}`}
                        className="rounded-full px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-80 whitespace-nowrap"
                        style={{ background: "var(--brand-navy)", color: "#fff" }}
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {confirmingBulk && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isPending) setConfirmingBulk(false);
          }}
        >
          <div className="my-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-neutral-900">
              Mark {selectedIds.size} student{selectedIds.size === 1 ? "" : "s"} as complete?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              For each selected student, this cancels any remaining un-logged
              classes and closes out their enrollment today, moving them off
              the active calendar.
            </p>

            {bulkError && <p className="mt-2 text-xs text-red-600">{bulkError}</p>}

            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setConfirmingBulk(false)}
                disabled={isPending}
                className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkComplete}
                disabled={isPending}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isPending ? "Completing…" : "Yes, mark complete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
