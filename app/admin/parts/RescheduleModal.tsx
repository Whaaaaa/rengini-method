"use client";

import { useEffect, useState } from "react";
import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

const LA_TZ = "America/Los_Angeles";

type ReschedulableAppt = {
  id: number;
  startsAt: string;
  endsAt: string;
  studentName: string | null;
  status?: string;
  onHoliday?: boolean;
  isHoliday?: boolean;
};

type RescheduleModalProps = {
  target: ReschedulableAppt | null;
  onClose: () => void;
  onSuccess?: () => void;
  variant?: "calendar" | "dashboard";
};

function fmtTimeRange(isoStart: string, isoEnd: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeStyle: "short",
    timeZone: LA_TZ,
  });
  return `${fmt.format(new Date(isoStart))} – ${fmt.format(new Date(isoEnd))}`;
}

// Convert LA wall time (from <input type="datetime-local">) → UTC Date
function laStringToUtcDate(laLocal: string): Date {
  // laLocal is "YYYY-MM-DDTHH:mm" interpreted as LA local time
  return fromZonedTime(laLocal, LA_TZ);
}

export function RescheduleModal({
  target,
  onClose,
  onSuccess,
  variant = "calendar",
}: RescheduleModalProps) {
  const [rescheduleTimeLocal, setRescheduleTimeLocal] = useState("");
  const [loading, setLoading] = useState(false);

  // Prefill input when opening
  useEffect(() => {
    if (target) {
      setRescheduleTimeLocal(
        formatInTimeZone(target.startsAt, LA_TZ, "yyyy-MM-dd'T'HH:mm"),
      );
    } else {
      setRescheduleTimeLocal("");
    }
  }, [target]);

  // If no target, don't render anything
  if (!target) return null;

  const isHoliday = target.onHoliday || target.isHoliday;

  async function handleSubmit(mode: "single" | "series") {
    // 🔒 Extra runtime + type safety: narrow inside the handler
    if (!target) {
      // Shouldn't happen because we don't render when target is null,
      // but this keeps TypeScript happy and guards against weird calls.
      return;
    }

    if (!rescheduleTimeLocal) {
      alert("Please choose a new date & time.");
      return;
    }

    const newStart = laStringToUtcDate(rescheduleTimeLocal);
    if (isNaN(newStart.getTime())) {
      alert("Invalid date/time value.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/appointments/reschedule", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appointmentId: target.id,
          mode,
          newStartISO: newStart.toISOString(),
        }),
      });

      if (!res.ok) {
        console.error("Reschedule API error", res.status, await res.text());
        throw new Error("Failed to submit reschedule request");
      }

      onClose();
      onSuccess?.();
    } catch (err) {
      console.error(err);
      alert("Something went wrong while sending the reschedule request.");
    } finally {
      setLoading(false);
    }
  }

  const overlayClass =
    variant === "dashboard"
      ? "fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
      : "fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/30 p-4";

  const panelClass =
    variant === "dashboard"
      ? "my-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-100 bg-white p-5 shadow-2xl"
      : "my-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-lg bg-white p-5 shadow-xl";

  return (
    <div className={overlayClass}>
      <div className={panelClass}>
        <h2 className="mb-2 text-lg font-semibold text-neutral-900">
          Reschedule session
        </h2>
        <p className="mb-1 text-sm text-neutral-800">
          {target.studentName ?? "Unnamed student"}
        </p>
        <p className="mb-3 text-xs text-neutral-600">
          Currently: {fmtTimeRange(target.startsAt, target.endsAt)}{" "}
          {isHoliday ? "(holiday)" : ""}
        </p>

        <label className="mb-3 block text-sm">
          <span className="mb-1 block text-xs font-medium text-neutral-600">
            New date &amp; time (America/Los_Angeles)
          </span>
          <input
            type="datetime-local"
            className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500/70 focus:border-blue-500"
            value={rescheduleTimeLocal}
            onChange={(e) => setRescheduleTimeLocal(e.target.value)}
          />
        </label>

        <p className="mb-4 text-xs text-neutral-600">
          Choose whether to reschedule only this session, or this session and
          all subsequent ones in the series.
        </p>

        <div className="flex flex-col gap-2 text-sm">
          <button
            type="button"
            disabled={loading}
            className="w-full rounded-full bg-blue-600 px-4 py-2 font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-70"
            onClick={() => handleSubmit("single")}
          >
            {loading ? "Submitting…" : "Reschedule this session only"}
          </button>
          <button
            type="button"
            disabled={loading}
            className="w-full rounded-full bg-emerald-600 px-4 py-2 font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
            onClick={() => handleSubmit("series")}
          >
            {loading
              ? "Submitting…"
              : "Modify this and all subsequent sessions"}
          </button>
          <button
            type="button"
            className="w-full rounded-full border border-neutral-200 bg-white px-4 py-2 font-medium text-neutral-700 shadow-sm hover:border-neutral-300"
            onClick={onClose}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
