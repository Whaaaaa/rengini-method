"use client";

import { useEffect, useRef, useState } from "react";
import TopNav from "../../../parts/TopNav";
import TopicsSettingsCard from "../../../parts/TopicsSettingCard";

type ProgramType = "FULL" | "LETTERS" | "CODE_METHOD";

type ProgramRow = {
  id: number;
  programType: ProgramType;
  displayName: string;
  basePriceCents: number;
  discountCents: number;
  isActive: boolean;
};

function centsToDollars(cents: number) {
  return (cents / 100).toFixed(2);
}
function dollarsToCents(v: string) {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

type ConfettiPiece = {
  x: number; y: number; vx: number; vy: number;
  rot: number; vr: number; size: number;
  life: number; born: number;
  shape: "rect" | "circle"; color: string;
};

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min;
}

export default function ProgramsSettingsPage() {
  const [rows, setRows] = useState<ProgramRow[] | null>(null);
  const [savingId, setSavingId] = useState<number | null>(null);
  const [status, setStatus] = useState<null | { type: "ok" | "err"; text: string }>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const piecesRef = useRef<ConfettiPiece[]>([]);

  function burstConfetti() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const now = performance.now();
    const originX = canvas.width * 0.5;
    const originY = canvas.height * 0.18;
    const colors = ["#10b981", "#06b6d4", "#f59e0b", "#ef4444", "#6366f1", "#14b8a6"];

    const newPieces: ConfettiPiece[] = [];
    for (let i = 0; i < 120; i++) {
      const angle = rand(-Math.PI * 0.9, -Math.PI * 0.1);
      const speed = rand(5, 14);
      newPieces.push({
        x: originX + rand(-10, 10), y: originY + rand(-6, 6),
        vx: Math.cos(angle) * speed + rand(-1.2, 1.2),
        vy: Math.sin(angle) * speed + rand(-1.2, 1.2),
        rot: rand(0, Math.PI * 2), vr: rand(-0.25, 0.25),
        size: rand(4, 9), life: rand(900, 1400), born: now,
        shape: Math.random() > 0.25 ? "rect" : "circle",
        color: colors[Math.floor(Math.random() * colors.length)],
      });
    }

    piecesRef.current = [...piecesRef.current, ...newPieces];

    const tick = (t: number) => {
      const c = canvasRef.current;
      if (!c) return;
      const context = c.getContext("2d");
      if (!context) return;
      context.clearRect(0, 0, c.width, c.height);

      const next: ConfettiPiece[] = [];
      for (const p of piecesRef.current) {
        const age = t - p.born;
        if (age > p.life) continue;
        p.vx *= 0.995; p.vy = p.vy * 0.995 + 0.22;
        p.x += p.vx; p.y += p.vy; p.rot += p.vr;
        context.save();
        context.translate(p.x, p.y); context.rotate(p.rot);
        context.globalAlpha = Math.max(0, 1 - age / p.life);
        context.fillStyle = p.color;
        if (p.shape === "circle") {
          context.beginPath(); context.arc(0, 0, p.size * 0.5, 0, Math.PI * 2); context.fill();
        } else {
          context.fillRect(-p.size * 0.5, -p.size * 0.35, p.size, p.size * 0.7);
        }
        context.restore();
        next.push(p);
      }
      piecesRef.current = next;
      if (next.length > 0) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        context.clearRect(0, 0, c.width, c.height);
        rafRef.current = null;
      }
    };

    if (rafRef.current == null) rafRef.current = requestAnimationFrame(tick);
  }

  async function loadPrograms() {
    const res = await fetch("/api/programs", { cache: "no-store" });
    const j = await res.json();
    if (j?.ok) setRows(j.programs);
  }

  useEffect(() => {
    loadPrograms();
    return () => { if (rafRef.current != null) cancelAnimationFrame(rafRef.current); };
  }, []);

  async function saveRow(row: ProgramRow) {
    setSavingId(row.id);
    setStatus(null);
    try {
      const res = await fetch("/api/programs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: row.id,
          displayName: row.displayName,
          basePriceCents: row.basePriceCents,
          discountCents: row.discountCents,
          isActive: row.isActive,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j?.ok) throw new Error(j?.error || "Failed to save");
      await loadPrograms();
      setStatus({ type: "ok", text: "Programs updated! Pricing is live across the site." });
      burstConfetti();
    } catch (e: any) {
      setStatus({ type: "err", text: e?.message || "Failed to save program." });
    } finally {
      setSavingId(null);
    }
  }

  const input =
    "w-40 rounded-md border px-2 py-1 text-sm shadow-sm focus:outline-none focus:ring-1";

  if (!rows) {
    return (
      <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
        <TopNav />
        <div className="mx-auto max-w-5xl">
          <div
            className="rounded-2xl p-6 shadow-sm"
            style={{ background: "#fff", border: "1.5px solid var(--border)" }}
          >
            <div className="text-sm font-medium" style={{ color: "var(--muted)" }}>Loading…</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-50" aria-hidden="true" />

      <TopNav />

      <div className="mx-auto max-w-5xl">
        <div className="mb-6">
          <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
            Program settings
          </h1>
          <p className="mt-1 text-sm font-medium" style={{ color: "var(--muted)" }}>
            Edit program pricing and topics used across the dashboard, calculator, and invoices.
          </p>
        </div>

        {status && (
          <div
            className="mb-4 flex items-start gap-2 rounded-2xl px-4 py-3 text-sm shadow-sm"
            style={
              status.type === "ok"
                ? { background: "rgba(16,185,129,0.08)", border: "1.5px solid rgba(16,185,129,0.25)", color: "#059669" }
                : { background: "rgba(239,68,68,0.08)", border: "1.5px solid rgba(239,68,68,0.25)", color: "#dc2626" }
            }
          >
            <span className="mt-0.5 text-lg">{status.type === "ok" ? "✅" : "⚠️"}</span>
            <div className="flex-1">
              <div className="font-semibold">{status.type === "ok" ? "Saved" : "Something went wrong"}</div>
              <div className="text-sm opacity-90">{status.text}</div>
            </div>
            <button
              type="button"
              onClick={() => setStatus(null)}
              className="rounded-full px-2 py-1 text-xs font-medium opacity-70 hover:opacity-100"
              aria-label="Dismiss message"
            >
              ✕
            </button>
          </div>
        )}

        <section
          className="rounded-2xl p-5 shadow-sm"
          style={{ background: "#fff", border: "1.5px solid var(--border)" }}
        >
          <div className="mb-4">
            <h2 className="text-base font-black" style={{ color: "var(--brand-navy)" }}>Programs</h2>
            <p className="mt-0.5 text-xs font-medium" style={{ color: "var(--muted)" }}>
              Enter amounts in dollars. We store cents to avoid rounding issues.
            </p>
          </div>

          <div className="divide-y rounded-xl border" style={{ borderColor: "var(--border)" }}>
            {rows.map((p) => (
              <div
                key={p.id}
                className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                style={{ borderColor: "var(--border)" }}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold" style={{ color: "var(--brand-navy)" }}>{p.programType}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <input
                      className="w-full max-w-xs rounded-md border px-2 py-1 text-sm shadow-sm focus:outline-none focus:ring-1"
                      style={{ borderColor: "var(--border)" }}
                      value={p.displayName}
                      onChange={(e) =>
                        setRows((prev) =>
                          (prev ?? []).map((x) =>
                            x.id === p.id ? { ...x, displayName: e.target.value } : x,
                          ),
                        )
                      }
                    />
                    <label className="flex items-center gap-2 text-xs font-medium" style={{ color: "var(--muted)" }}>
                      <input
                        type="checkbox"
                        checked={p.isActive}
                        onChange={(e) =>
                          setRows((prev) =>
                            (prev ?? []).map((x) =>
                              x.id === p.id ? { ...x, isActive: e.target.checked } : x,
                            ),
                          )
                        }
                      />
                      Active
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium" style={{ color: "var(--muted)" }}>Base $</span>
                    <input
                      className={input}
                      style={{ borderColor: "var(--border)" }}
                      value={centsToDollars(p.basePriceCents)}
                      onChange={(e) => {
                        const cents = dollarsToCents(e.target.value);
                        setRows((prev) =>
                          (prev ?? []).map((x) =>
                            x.id === p.id ? { ...x, basePriceCents: cents } : x,
                          ),
                        );
                      }}
                      inputMode="decimal"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium" style={{ color: "var(--muted)" }}>Discount $</span>
                    <input
                      className={input}
                      style={{ borderColor: "var(--border)" }}
                      value={centsToDollars(p.discountCents)}
                      onChange={(e) => {
                        const cents = dollarsToCents(e.target.value);
                        setRows((prev) =>
                          (prev ?? []).map((x) =>
                            x.id === p.id ? { ...x, discountCents: cents } : x,
                          ),
                        );
                      }}
                      inputMode="decimal"
                    />
                  </div>

                  <button
                    onClick={() => saveRow(p)}
                    disabled={savingId === p.id}
                    className="inline-flex items-center rounded-full px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-70"
                    style={{ background: "var(--brand-navy)" }}
                  >
                    {savingId === p.id ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div
            className="mt-4 rounded-xl px-4 py-3 text-xs font-medium"
            style={{ background: "var(--brand-cream)", border: "1.5px solid var(--border)", color: "var(--muted)" }}
          >
            Tip: Invoices created after changes will use the updated program prices.
          </div>
        </section>

        <TopicsSettingsCard
          cardClassName="rounded-2xl p-5 shadow-sm"
          cardStyle={{ background: "#fff", border: "1.5px solid var(--border)" }}
          onOk={(msg) => setStatus({ type: "ok", text: msg })}
          onErr={(msg) => setStatus({ type: "err", text: msg })}
          onCelebrate={burstConfetti}
        />
      </div>
    </div>
  );
}
