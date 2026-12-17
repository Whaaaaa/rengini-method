"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export default function DeleteStudentButton({
  studentId,
  studentName,
}: {
  studentId: number;
  studentName: string;
}) {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleClose() {
    if (isPending) return;
    setOpen(false);
    setConfirmText("");
    setError(null);
  }

  function handleDelete() {
    setError(null);
    startTransition(async () => {
      const res = await fetch(`/api/students/${studentId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.push("/admin/students");
      } else {
        setError("Failed to delete student. Please try again.");
      }
    });
  }

  const confirmed =
    confirmText.trim().toLowerCase() === studentName.trim().toLowerCase();

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-xl border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
      >
        Delete student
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
              Delete {studentName}?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-neutral-600">
              This permanently deletes this student and{" "}
              <span className="font-semibold text-neutral-800">
                all associated records
              </span>{" "}
              — sessions, enrollments, invoices, appointments, and payment
              plans. This cannot be undone.
            </p>

            <div className="mt-4">
              <label className="mb-1 block text-xs font-semibold text-neutral-700">
                Type{" "}
                <span className="font-bold text-neutral-900">
                  {studentName}
                </span>{" "}
                to confirm
              </label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder={studentName}
                className="w-full rounded-lg border border-neutral-200 px-3 py-2 text-sm outline-none focus:border-red-300 focus:ring-2 focus:ring-red-100"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && confirmed && !isPending)
                    handleDelete();
                }}
              />
            </div>

            {error && (
              <p className="mt-2 text-xs text-red-600">{error}</p>
            )}

            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={handleClose}
                disabled={isPending}
                className="rounded-xl border border-neutral-200 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleDelete}
                disabled={!confirmed || isPending}
                className="rounded-xl px-4 py-2 text-sm font-semibold text-white transition disabled:cursor-not-allowed"
                style={{
                  background:
                    confirmed && !isPending ? "#dc2626" : "#fca5a5",
                }}
              >
                {isPending ? "Deleting…" : "Yes, delete student"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
