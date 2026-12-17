// app/parts/ProgramSummarySection.tsx
"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export type ProgramType = "FULL" | "LETTERS" | "CODE_METHOD";

export type ProgramSummaryItem = {
  enrollmentId: number;
  studentId: number;
  studentName: string;
  programType: ProgramType;
  level: string;
  startDate: string;
  endDate: string;
  totalSessions: number;
  completed: number;
  remaining: number;
  stage: string;
};

type Props = {
  programSummary: ProgramSummaryItem[];
  timeZone: string;
};

function normalizeProgramType(raw?: string | null): string {
  if (!raw) return "Unknown program";

  if (raw === "FULL") return "Full Program";
  if (raw === "LETTERS") return "Just Letters";

  return raw
    .toLowerCase()
    .split(/[_\s]+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

export default function ProgramSummarySection({ programSummary, timeZone }: Props) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // 🔹 Local copy of the list so we can update it immediately
  const [items, setItems] = useState<ProgramSummaryItem[]>(programSummary);

  // If server sends new data (e.g. after navigation), sync it
  useEffect(() => {
    setItems(programSummary);
  }, [programSummary]);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] =
    useState<ProgramSummaryItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openConfirm = (student: ProgramSummaryItem) => {
    setStudentToDelete(student);
    setError(null);
    setConfirmOpen(true);
  };

  const closeConfirm = () => {
    if (isDeleting) return;
    setConfirmOpen(false);
    setStudentToDelete(null);
    setError(null);
  };

  const handleConfirmDelete = async () => {
    if (!studentToDelete) return;

    setIsDeleting(true);
    setError(null);

    try {
      const res = await fetch(`/api/students/${studentToDelete.studentId}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error || "Failed to delete student");
      }

      // ✅ Optimistically update local list
      setItems((prev) =>
        prev.filter((p) => p.studentId !== studentToDelete.studentId)
      );

      // Optional: also refresh server data
      startTransition(() => {
        router.refresh();
      });

      setConfirmOpen(false);
      setStudentToDelete(null);
    } catch (err) {
      setError((err as Error).message ?? "Something went wrong");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section className="rounded-2xl border border-emerald-50 bg-white/80 p-4 shadow-sm backdrop-blur">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-neutral-900">
            Program summary
          </h2>
          <p className="text-xs text-neutral-500">
            Overview of active students, their programs, and progress.
          </p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50/60 px-4 py-6 text-center text-sm text-neutral-600">
          No active programs yet. New students will appear here after intake.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((p) => {
            const pct =
              p.totalSessions === 0
                ? 0
                : Math.min(100, Math.round((p.completed / p.totalSessions) * 100));

            const start = new Intl.DateTimeFormat("en-US", {
              dateStyle: "medium",
              timeZone,
            }).format(new Date(String(p.startDate) + "T00:00:00.000Z"));

            const end = new Intl.DateTimeFormat("en-US", {
              dateStyle: "medium",
              timeZone,
            }).format(new Date(String(p.endDate) + "T00:00:00.000Z"));

            const label = normalizeProgramType(p.programType);
            const isFull = p.programType === "FULL";
            const isLetters = p.programType === "LETTERS";

            const colorClasses = isFull
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"
              : "bg-sky-50 text-sky-700 ring-1 ring-sky-100";

            return (
              <Link
                key={p.enrollmentId}
                href={`admin/students/${p.studentId}`}
                className="block rounded-xl border border-neutral-100 bg-white px-3 py-3 text-sm shadow-sm transition hover:shadow-md hover:border-emerald-200"
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <div className="font-medium text-neutral-900">
                    {p.studentName}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${colorClasses}`}
                    >
                      {label}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        openConfirm(p);
                      }}
                      className="inline-flex items-center rounded-full border border-red-100 bg-red-50 px-2 py-[3px] text-[10px] font-semibold text-red-700 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div className="mb-1 flex items-center justify-between text-[11px] text-neutral-500">
                  <span>{p.stage}</span>
                  <span>
                    {start} – {end}
                  </span>
                </div>

                <div className="mt-1">
                  <div className="mb-1 flex items-center justify-between text-[11px] text-neutral-500">
                    <span>
                      {p.completed}/{p.totalSessions} sessions completed
                    </span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-[width]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {confirmOpen && studentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/30 p-4">
          <div className="my-auto max-h-[85vh] w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-5 shadow-lg">
            <h3 className="text-base font-semibold text-neutral-900">
              Delete student?
            </h3>
            <p className="mt-2 text-sm text-neutral-600">
              This will permanently remove{" "}
              <span className="font-medium">{studentToDelete.studentName}</span>{" "}
              and their program data. This action cannot be undone.
            </p>

            {error && (
              <p className="mt-2 text-sm text-red-600">
                {error}
              </p>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={closeConfirm}
                disabled={isDeleting || isPending}
                className="inline-flex items-center rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting || isPending}
                className="inline-flex items-center rounded-full bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
