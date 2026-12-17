// app/parts/DashboardScheduleClient.tsx
"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { formatInTimeZone } from "date-fns-tz";
import { RescheduleModal } from "./RescheduleModal";
import { MarkCompleteModal, MarkCompleteTarget } from "./MarkCompleteModal";

const LA_TZ = "America/Los_Angeles";

type DashboardAppt = {
  id: number;
  startsAt: string; // ISO (UTC)
  endsAt: string; // ISO (UTC)
  studentName: string | null;
  status: string;
  isHoliday: boolean;
  completed: boolean;
  topicOneWord: string | null;
  notes: string | null;
};

type Props = {
  appointments: DashboardAppt[];
  timeZone: string;
};

type SelectedAppt = DashboardAppt | null;

function fmtTimeRange(isoStart: string, isoEnd: string) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeStyle: "short",
    timeZone: LA_TZ,
  });
  return `${fmt.format(new Date(isoStart))} – ${fmt.format(new Date(isoEnd))}`;
}

function fmtDateHeader(key: string) {
  const d = new Date(key + "T00:00:00");
  return format(d, "EEEE, MMM d");
}

export default function DashboardScheduleClient({ appointments }: Props) {
  const router = useRouter();

  const [rescheduleTarget, setRescheduleTarget] =
    useState<SelectedAppt>(null);

  const [completeTarget, setCompleteTarget] =
    useState<SelectedAppt>(null);

  // Group by LA local day
  const grouped = useMemo(() => {
    const acc: Record<string, DashboardAppt[]> = {};
    for (const a of appointments) {
      const key = formatInTimeZone(a.startsAt, LA_TZ, "yyyy-MM-dd");
      (acc[key] ||= []).push(a);
    }
    Object.values(acc).forEach((list) =>
      list.sort(
        (a, b) =>
          new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime(),
      ),
    );
    return acc;
  }, [appointments]);

  const dayKeys = useMemo(() => Object.keys(grouped).sort(), [grouped]);

  return (
    <>
      <div className="space-y-6">
        {dayKeys.map((dayKey) => {
          const appts = grouped[dayKey];
          return (
            <section key={dayKey} className="mb-4">
              <h3 className="mb-2 text-base font-semibold text-neutral-900">
                {fmtDateHeader(dayKey)}
              </h3>
              <div className="divide-y rounded-xl border border-neutral-200 bg-white/80 shadow-sm">
                {appts.map((a) => {
                  const badge = a.isHoliday
                    ? "Holiday"
                    : a.status === "canceled"
                    ? "Canceled"
                    : "Booked";
                  const badgeClass = a.isHoliday
                    ? "bg-red-50 text-red-700 ring-red-100"
                    : a.status === "canceled"
                    ? "bg-neutral-100 text-neutral-700 ring-neutral-200"
                    : "bg-blue-50 text-blue-700 ring-blue-100";

                  const startsAtDate = new Date(a.startsAt);
                  const isPastOrToday =
                    startsAtDate <= new Date() && a.status !== "canceled";

                  return (
                    <div
                      key={a.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-neutral-900">
                          {fmtTimeRange(a.startsAt, a.endsAt)}
                        </div>
                        <div className="text-xs text-neutral-600">
                          {a.studentName ?? "—"}{" "}
                          {a.isHoliday
                            ? "(holiday)"
                            : a.status === "canceled"
                            ? "(canceled)"
                            : ""}
                        </div>

                        {a.completed && (
                          <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                            <span>✓ Completed</span>
                            {a.topicOneWord && (
                              <span className="text-emerald-700/80">
                                • {a.topicOneWord}
                              </span>
                            )}
                          </div>
                        )}

                        {a.notes && (
                          <div className="mt-0.5 text-[11px] text-neutral-500">
                            {a.notes}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ${badgeClass}`}
                        >
                          {badge}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-[11px] font-medium text-neutral-700 shadow-sm transition hover:border-blue-300 hover:text-blue-700"
                            onClick={() => setRescheduleTarget(a)}
                          >
                            Reschedule
                          </button>
                          {isPastOrToday && (
                            <button
                              type="button"
                              className="rounded-full bg-emerald-600 px-3 py-1.5 text-[11px] font-medium text-white shadow-sm transition hover:bg-emerald-700"
                              onClick={() => setCompleteTarget(a)}
                            >
                              {a.completed ? "Update notes" : "Mark complete"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>

      <RescheduleModal
        target={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onSuccess={() => router.refresh()}
        variant="dashboard"
      />

      <MarkCompleteModal
        target={
          completeTarget
            ? ({
                ...completeTarget,
                isHoliday: completeTarget.isHoliday,
              } as MarkCompleteTarget)
            : null
        }
        onClose={() => setCompleteTarget(null)}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
