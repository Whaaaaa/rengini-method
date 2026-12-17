"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export default function CompleteProgramButton({
  studentId,
  studentName,
  pendingCount,
}: {
  studentId: number;
  studentName: string;
  pendingCount: number;
}) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleClose() {
    if (isPending) return;
    setOpen(false);
    setError(null);
  }

  function handleComplete() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/students/${studentId}/complete-program`, {
        method: "POST",
      });
      if (res.ok) {
        router.push("/admin/students");
        router.refresh();
      } else {
        const j = await res.json().catch(() => null);
        setError(j?.error || "Failed to complete program. Please try again.");
      }
    });
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-xl border border-emerald-200 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
      >
        Mark program complete
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) handleClose();
          }}
        >
          <div className="my-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold text-neutral-900">
              Mark {studentName}&rsquo;s program as complete?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              {pendingCount > 0 ? (
                <>
                  This will cancel{" "}
                  <span className="font-semibold text-neutral-800">
                    {pendingCount} remaining un-logged class{pendingCount === 1 ? "" : "es"}
                  </span>{" "}
                  and close out the enrollment today, moving this student off
                  the active calendar.
                </>
              ) : (
                <>
                  This will close out the enrollment today, moving this
                  student off the active calendar.
                </>
              )}
            </p>

            {error && <p className="mt-2 text-xs text-red-600">{error}</p>}

            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={handleClose}
                disabled={isPending}
                className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleComplete}
                disabled={isPending}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {isPending ? "Completing…" : "Yes, mark complete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
