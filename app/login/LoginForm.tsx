"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import Image from "next/image";
import PublicHeader from "../_components/PublicHeader";

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "0.75rem",
  fontWeight: 700,
  marginBottom: "0.375rem",
  color: "var(--brand-navy)",
  letterSpacing: "0.04em",
  textTransform: "uppercase",
};

const inputClassName =
  "w-full rounded-xl px-3.5 py-2.5 text-sm outline-none transition focus:border-[color:var(--brand-teal)] focus:ring-2 focus:ring-[color:var(--ring)]";

const inputStyle: React.CSSProperties = {
  border: "1.5px solid var(--border)",
  color: "var(--text)",
  background: "#ffffff",
};

export default function LoginForm({ callbackUrl = "/admin" }: { callbackUrl?: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const fd = new FormData(e.currentTarget);

    const res = await signIn("credentials", {
      email: String(fd.get("email") || ""),
      password: String(fd.get("password") || ""),
      redirect: false,
    });

    if (res?.error) {
      setError("Invalid email or password");
      setLoading(false);
    } else {
      window.location.href = callbackUrl;
    }
  }

  return (
    <div className="min-h-screen" style={{ background: "var(--brand-cream)" }}>
      <PublicHeader />

      <main
        className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 pt-28 pb-16"
        style={{ background: "linear-gradient(135deg, #e8f4fd 0%, var(--brand-cream) 55%, #fff8ee 100%)" }}
      >
        {/* Soft accent glows, matching the homepage hero */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div
            className="absolute -right-24 -top-24 h-96 w-96 rounded-full opacity-20"
            style={{ background: "radial-gradient(circle, var(--brand-teal) 0%, transparent 70%)" }}
          />
          <div
            className="absolute -bottom-16 -left-16 h-72 w-72 rounded-full opacity-15"
            style={{ background: "radial-gradient(circle, var(--brand-gold) 0%, transparent 70%)" }}
          />
        </div>

        <div className="relative z-10 w-full max-w-sm">
          <div className="card-program rounded-3xl p-8 shadow-sm">
            <div className="mb-5 flex justify-center">
              <div
                className="rounded-2xl p-3 shadow-md"
                style={{ background: "#ffffff", border: "2px solid rgba(110,193,228,0.25)" }}
              >
                <Image
                  src="/logo.png"
                  alt="Rengini Method"
                  width={64}
                  height={64}
                  className="h-auto w-14"
                  priority
                />
              </div>
            </div>

            <h1 className="text-center text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
              Welcome back
            </h1>
            <p className="mt-1.5 text-center text-sm font-semibold" style={{ color: "var(--muted)" }}>
              Sign in to your Rengini Method account
            </p>
            <div className="divider-gold mx-auto mt-4 mb-6" />

            {error && (
              <p
                className="mb-4 rounded-xl px-4 py-3 text-center text-sm font-semibold"
                style={{ background: "#fef2f2", color: "#b91c1c", border: "1.5px solid #fecaca" }}
              >
                {error}
              </p>
            )}

            <form onSubmit={onSubmit} className="space-y-4">
              <div>
                <label htmlFor="email" style={labelStyle}>
                  Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  className={inputClassName}
                  style={inputStyle}
                  required
                />
              </div>
              <div>
                <label htmlFor="password" style={labelStyle}>
                  Password
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  className={inputClassName}
                  style={inputStyle}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full justify-center text-sm disabled:opacity-60"
              >
                {loading ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
