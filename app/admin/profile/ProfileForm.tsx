"use client";

import { useState } from "react";

type ProfileUser = {
  id: number;
  name: string | null;
  email: string;
};

export default function ProfileForm({ user }: { user: ProfileUser }) {
  const [name, setName] = useState(user.name ?? "");
  const [email, setEmail] = useState(user.email);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password: password || undefined,
        }),
      });
      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j?.error || "Failed to save");
      setPassword("");
      setMessage({ type: "ok", text: "Profile saved." });
    } catch (err: any) {
      setMessage({ type: "err", text: err?.message || "Failed to save" });
    } finally {
      setSaving(false);
    }
  }

  const inputBase =
    "w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/60 focus:border-emerald-500";

  return (
    <form onSubmit={onSubmit} className="space-y-5 rounded-2xl border border-emerald-50 bg-white/80 p-5 shadow-sm">
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">Name</label>
        <input className={inputBase} value={name} onChange={(e) => setName(e.target.value)} />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">Email</label>
        <input
          type="email"
          className={inputBase}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600">New password (optional)</label>
        <input
          type="password"
          className={inputBase}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Leave blank to keep current password"
        />
      </div>

      {message && (
        <p className={message.type === "ok" ? "text-sm text-emerald-700" : "text-sm text-red-600"}>
          {message.text}
        </p>
      )}

      <button
        disabled={saving}
        className="inline-flex items-center rounded-full bg-emerald-600 px-5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
      >
        {saving ? "Saving…" : "Save profile"}
      </button>
    </form>
  );
}
