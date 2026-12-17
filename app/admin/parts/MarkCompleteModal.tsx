"use client";

import { useEffect, useState } from "react";
import { formatInTimeZone } from "date-fns-tz";

const LA_TZ = "America/Los_Angeles";

export type MarkCompleteTarget = {
  id: number; // appointment id
  startsAt: string; // ISO
  endsAt: string; // ISO
  studentName: string | null;
  completed: boolean;
  topicOneWord: string | null;
  notes: string | null;
  isHoliday?: boolean;
};

type Props = {
  target: MarkCompleteTarget | null;
  onClose: () => void;
  onSuccess?: () => void;
};

type TopicRow = { id: number; label: string };

function fmtTimeRange(isoStart: string, isoEnd: string) {
  const start = formatInTimeZone(isoStart, LA_TZ, "h:mm a");
  const end = formatInTimeZone(isoEnd, LA_TZ, "h:mm a");
  return `${start} – ${end}`;
}

export function MarkCompleteModal({ target, onClose, onSuccess }: Props) {
  const [topicOneWord, setTopicOneWord] = useState("");
  const [sessionNotes, setSessionNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const [topics, setTopics] = useState<TopicRow[]>([]);
  const [topicsLoading, setTopicsLoading] = useState(false);

  useEffect(() => {
    if (target) {
      setTopicOneWord(target.topicOneWord ?? "");
      setSessionNotes(target.notes ?? "");
    } else {
      setTopicOneWord("");
      setSessionNotes("");
    }
  }, [target]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      if (!target) return;

      setTopicsLoading(true);
      try {
        const res = await fetch(
          `/api/topics/for-appointment?appointmentId=${target.id}`,
          { cache: "no-store" },
        );
        const j = await res.json();
        if (!res.ok || !j?.ok) throw new Error(j?.error || "Failed to load topics");
        if (!cancelled) setTopics(j.topics ?? []);
      } catch (e) {
        console.error(e);
        if (!cancelled) setTopics([]);
      } finally {
        if (!cancelled) setTopicsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [target?.id]);

  async function handleSubmit() {
    if (!target) return;

    if (!topicOneWord.trim()) {
      alert("Please choose a topic.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          appointmentId: target.id,
          topicOneWord: topicOneWord.trim(),
          notes: sessionNotes.trim() || undefined,
        }),
      });

      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j?.error || "Failed to log session");

      onSuccess?.();
      onClose();
    } catch (err) {
      console.error(err);
      alert("Something went wrong while marking this session completed.");
    } finally {
      setLoading(false);
    }
  }

  if (!target) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4">
      <div className="my-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border border-neutral-100 bg-white p-5 shadow-2xl">
        <h2 className="mb-1 text-lg font-semibold text-neutral-900">
          {target.completed ? "Update notes" : "Mark session completed"}
        </h2>

        <p className="mb-1 text-sm font-medium text-neutral-800">
          {target.studentName ?? "Unnamed student"}
        </p>

        <p className="mb-3 text-xs text-neutral-600">
          {fmtTimeRange(target.startsAt, target.endsAt)}{" "}
          {target.isHoliday ? "(holiday)" : ""}
        </p>

        <div className="mb-4 space-y-2">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-600">
              Topic
            </label>
            <select
              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
              value={topicOneWord}
              onChange={(e) => setTopicOneWord(e.target.value)}
              disabled={topicsLoading}
            >
              <option value="">
                {topicsLoading ? "Loading topics…" : "Choose a topic…"}
              </option>
              {topics.map((t) => (
                <option key={t.id} value={t.label}>
                  {t.label}
                </option>
              ))}
            </select>

            {!topicsLoading && topics.length === 0 && (
              <div className="mt-1 text-[11px] text-neutral-500">
                No topics configured for this program yet.
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-neutral-600">
              Notes (optional)
            </label>
            <textarea
              className="w-full rounded-lg border border-neutral-200 bg-white px-2 py-1.5 text-xs shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500"
              rows={3}
              placeholder="Any details you want to remember from this lesson…"
              value={sessionNotes}
              onChange={(e) => setSessionNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-2 text-sm">
          <button
            type="button"
            disabled={loading}
            className="w-full rounded-full bg-emerald-600 px-4 py-2 font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
            onClick={handleSubmit}
          >
            {loading ? "Saving…" : "Save as completed"}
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