"use client";

import { useEffect, useMemo, useState } from "react";

type ProgramType = "FULL" | "LETTERS" | "CODE_METHOD";
type Level = "LEVEL1" | "LEVEL2";
type LevelFilter = "ALL" | Level;

type ProgramRow = {
  id: number;
  programType: ProgramType;
  displayName: string;
  isActive: boolean;
};

type Topic = {
  id: number;
  programType: ProgramType;
  level: Level | null;
  label: string;
  sortOrder: number;
  isActive: boolean;
};

type Props = {
  cardClassName: string;
  cardStyle?: React.CSSProperties;
  onOk?: (msg: string) => void;
  onErr?: (msg: string) => void;
  onCelebrate?: () => void;
};

const LEVEL_FILTERS: LevelFilter[] = ["ALL", "LEVEL1", "LEVEL2"];

export default function TopicsSettingsCard({
  cardClassName,
  cardStyle,
  onOk,
  onErr,
  onCelebrate,
}: Props) {
  const [programs, setPrograms] = useState<ProgramRow[]>([]);
  const [programType, setProgramType] = useState<ProgramType>("FULL");
  const [levelFilter, setLevelFilter] = useState<LevelFilter>("ALL");

  const [topics, setTopics] = useState<Topic[]>([]);
  const [loading, setLoading] = useState(false);

  const activePrograms = useMemo(
    () => programs.filter((p) => p.isActive),
    [programs],
  );

  async function loadPrograms() {
    const res = await fetch("/api/programs", { cache: "no-store" });
    const j = await res.json();
    if (j?.ok) setPrograms(j.programs ?? []);
  }

  async function loadTopics(nextProgramType = programType, nextLevel = levelFilter) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/topics?programType=${nextProgramType}&level=${nextLevel}`,
        { cache: "no-store" },
      );
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Failed to load topics");
      setTopics(j.topics ?? []);
    } catch (e: any) {
      console.error(e);
      onErr?.(e?.message || "Failed to load topics.");
      setTopics([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    (async () => {
      await loadPrograms();
    })();
  }, []);

  // ensure selected program exists after load
  useEffect(() => {
    if (programs.length === 0) return;
    const exists = programs.some((p) => p.programType === programType);
    const fallback = programs[0]?.programType;
    const next = exists ? programType : fallback;
    if (next && next !== programType) setProgramType(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programs]);

  useEffect(() => {
    loadTopics();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [programType, levelFilter]);

  async function updateTopic(
    id: number,
    patch: Partial<Pick<Topic, "label" | "isActive" | "sortOrder">>,
  ) {
    setLoading(true);
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, ...patch }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Failed to update topic");

      await loadTopics();
      onOk?.("Topics updated!");
    } catch (e: any) {
      console.error(e);
      onErr?.(e?.message || "Failed to update topic.");
    } finally {
      setLoading(false);
    }
  }

  async function addTopic() {
    const label = prompt("New topic name:");
    if (!label?.trim()) return;

    setLoading(true);
    try {
      const level = levelFilter === "ALL" ? null : levelFilter;
      const maxSort = topics.reduce((m, t) => Math.max(m, t.sortOrder ?? 0), 0);

      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          programType,
          level,
          label: label.trim(),
          sortOrder: maxSort + 10,
          isActive: true,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Failed to create topic");

      await loadTopics();
      onOk?.("Topic added!");
      onCelebrate?.();
    } catch (e: any) {
      console.error(e);
      onErr?.(e?.message || "Failed to add topic.");
    } finally {
      setLoading(false);
    }
  }

  function setLocalLabel(id: number, label: string) {
    setTopics((prev) => prev.map((t) => (t.id === id ? { ...t, label } : t)));
  }

  return (
    <section className={`${cardClassName} mt-6`} style={cardStyle}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-black" style={{ color: "var(--brand-navy)" }}>Topics</h2>
          <p className="mt-0.5 text-xs font-medium" style={{ color: "var(--muted)" }}>
            Configure which topics appear in “Mark session completed”.
          </p>
        </div>

        <button
          onClick={addTopic}
          disabled={loading}
          className="inline-flex items-center rounded-full px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
          style={{ background: "var(--brand-navy)" }}
        >
          + Add topic
        </button>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="text-xs text-neutral-500">Program</div>
        <select
          className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-sm"
          value={programType}
          onChange={(e) => setProgramType(e.target.value as ProgramType)}
          disabled={loading || activePrograms.length === 0}
        >
          {(activePrograms.length ? activePrograms : programs).map((p) => (
            <option key={p.id} value={p.programType}>
              {p.displayName} ({p.programType})
            </option>
          ))}
        </select>

        <div className="ml-3 text-xs text-neutral-500">Level</div>
        <select
          className="rounded-lg border border-neutral-200 bg-white px-2 py-1 text-sm"
          value={levelFilter}
          onChange={(e) => setLevelFilter(e.target.value as LevelFilter)}
          disabled={loading}
        >
          {LEVEL_FILTERS.map((lv) => (
            <option key={lv} value={lv}>
              {lv}
            </option>
          ))}
        </select>

        <button
          onClick={() => loadTopics()}
          disabled={loading}
          className="ml-auto rounded-full border border-neutral-200 bg-white px-3 py-1.5 text-xs font-medium text-neutral-700 hover:border-neutral-300 disabled:opacity-60"
        >
          {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      <div className="divide-y divide-neutral-100 rounded-xl border border-neutral-100 bg-white">
        {topics.length === 0 ? (
          <div className="px-4 py-4 text-sm text-neutral-500">
            {loading ? "Loading topics…" : "No topics yet for this selection."}
          </div>
        ) : (
          topics.map((t) => (
            <div key={t.id} className="flex items-center gap-3 px-4 py-3">
              <input
                className="flex-1 rounded-md border border-neutral-200 bg-white px-2 py-1 text-sm shadow-sm focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-300"
                value={t.label}
                onChange={(e) => setLocalLabel(t.id, e.target.value)}
                onBlur={() => updateTopic(t.id, { label: t.label.trim() })}
                disabled={loading}
              />

              <label className="flex items-center gap-2 text-xs text-neutral-600">
                <input
                  type="checkbox"
                  checked={t.isActive}
                  onChange={(e) => updateTopic(t.id, { isActive: e.target.checked })}
                  disabled={loading}
                />
                Active
              </label>
            </div>
          ))
        )}
      </div>

      <div className="mt-3 text-xs text-neutral-600">
        Tip: Topics with level set to <span className="font-medium">null</span> apply to both levels.
      </div>
    </section>
  );
}