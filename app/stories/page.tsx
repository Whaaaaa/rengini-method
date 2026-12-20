import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import Link from "next/link";
import Image from "next/image";
import PublicHeader from "../_components/PublicHeader";
import VideoTestimonials from "../_components/VideoTestimonials";
import FeaturedTestimonials from "../_components/FeaturedTestimonials";
import { ALL_TESTIMONIALS, VIDEO_TESTIMONIALS } from "../_components/testimonialsData";

// Unlisted page: keep it out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

const programColors: Record<string, string> = {
  "Full Program":     "var(--brand-navy)",
  "Just Letters":     "var(--brand-gold)",
  "Code Method":      "#3b82f6",
  "Teacher Training": "#7c3aed",
};

function Stars() {
  return (
    <div className="flex gap-0.5" style={{ color: "var(--brand-gold)" }}>
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );
}

export default async function TestimonialsPage() {
  const session = await getServerSession(authOptions);

  return (
    <div className="min-h-screen" style={{ background: "var(--brand-cream)" }}>
      <PublicHeader isLoggedIn={!!session} />

      {/* Hero */}
      <section
        className="px-6 pb-20 pt-32 text-center"
        style={{ background: "linear-gradient(135deg, var(--brand-navy-deep) 0%, var(--brand-navy) 100%)" }}
      >
        <div className="mx-auto max-w-2xl">
          <div className="mb-4 flex justify-center">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl text-2xl"
              style={{ background: "var(--brand-gold)", color: "var(--brand-navy)" }}
            >
              ⭐
            </div>
          </div>
          <span
            className="inline-block rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-widest text-white"
            style={{ background: "rgba(255,255,255,0.15)" }}
          >
            Real families, real results
          </span>
          <h1 className="mt-4 text-4xl font-black text-white md:text-5xl">
            Stories of transformation
          </h1>
          <p className="mx-auto mt-5 max-w-lg font-semibold leading-relaxed" style={{ color: "rgba(255,255,255,0.70)" }}>
            Every child who learns to read their siddur carries that gift forever.
            Here is what parents, students, and educators say about the Rengini Method.
          </p>
        </div>
      </section>

      {/* Video testimonials */}
      <section className="px-6 py-20" style={{ background: "linear-gradient(180deg, #f0f8ff 0%, var(--brand-cream) 100%)" }}>
        <div className="mx-auto max-w-5xl">
          <div className="mb-10 text-center">
            <span
              className="inline-block rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-widest"
              style={{ background: "var(--brand-peach)", color: "var(--brand-navy)" }}
            >
              Video testimonials
            </span>
            <h2 className="mt-4 text-2xl font-black md:text-3xl" style={{ color: "var(--brand-navy)" }}>
              Hear it in their own words
            </h2>
          </div>
          <VideoTestimonials videos={VIDEO_TESTIMONIALS.filter((v) => v.real)} />
        </div>
      </section>

      {/* Featured testimonials */}
      <FeaturedTestimonials />

      {/* Written testimonials grid */}
      <section className="px-6 py-16" style={{ background: "var(--brand-cream)" }}>
        <div className="mx-auto max-w-6xl">
          <div className="mb-10 text-center">
            <span
              className="inline-block rounded-full px-4 py-1.5 text-xs font-black uppercase tracking-widest"
              style={{ background: "var(--brand-teal)", color: "#fff" }}
            >
              Written testimonials
            </span>
            <h2 className="mt-4 text-2xl font-black md:text-3xl" style={{ color: "var(--brand-navy)" }}>
              What families are saying
            </h2>
          </div>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {ALL_TESTIMONIALS.filter((t) => t.real).map((t) => (
              <div
                key={t.id}
                className="card-program flex flex-col rounded-2xl p-6 shadow-sm"
                style={t.real ? { borderLeft: "4px solid var(--brand-teal)" } : undefined}
              >
                <div className="flex items-center justify-between">
                  <Stars />
                  {t.real && (
                    <span
                      className="flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide"
                      style={{ background: "rgba(110,193,228,0.15)", color: "var(--brand-teal)" }}
                    >
                      <svg viewBox="0 0 16 16" fill="currentColor" className="h-3 w-3">
                        <path fillRule="evenodd" d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM0 8a8 8 0 1116 0A8 8 0 010 8zm11.78-2.72a.75.75 0 00-1.06-1.06L7 7.94 5.28 6.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.06 0l4.25-4.25z" clipRule="evenodd" />
                      </svg>
                      Verified review
                    </span>
                  )}
                </div>
                <blockquote className="mt-4 flex-1 text-sm font-semibold leading-relaxed" style={{ color: "var(--brand-navy)" }}>
                  &ldquo;{t.quote}&rdquo;
                </blockquote>
                <div
                  className="mt-5 flex items-center justify-between border-t pt-4"
                  style={{ borderColor: "var(--border)" }}
                >
                  <div>
                    <div className="text-sm font-black" style={{ color: "var(--brand-navy)" }}>{t.name}</div>
                    <div className="mt-0.5 text-xs font-medium" style={{ color: "var(--muted)" }}>{t.role}</div>
                  </div>
                  <span
                    className="rounded-full px-2.5 py-1 text-[11px] font-black text-white"
                    style={{ background: programColors[t.program] ?? "var(--brand-navy)" }}
                  >
                    {t.program}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section
        className="px-6 py-16 text-center"
        style={{ background: "linear-gradient(135deg, var(--brand-navy-deep) 0%, var(--brand-navy) 100%)" }}
      >
        <div className="mx-auto max-w-xl">
          <h2 className="text-2xl font-black text-white md:text-3xl">
            Ready to start your own story?
          </h2>
          <p className="mt-4 font-semibold leading-relaxed" style={{ color: "rgba(255,255,255,0.70)" }}>
            Join hundreds of families who have seen real, lasting results with the Rengini Method.
          </p>
          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link href="/#contact" className="btn-primary">🚀 Get in touch →</Link>
            <Link href="/#programs" className="btn-outline">View programs</Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 py-10" style={{ background: "var(--brand-navy-deep)" }}>
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-6 text-center md:flex-row md:justify-between md:text-left">
          <div className="flex items-center gap-3">
            <Image src="/logo.png" alt="Rengini Method" width={36} height={36} className="h-auto w-8" />
            <div>
              <div className="text-sm font-black text-white">Rengini Method</div>
              <div className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.45)" }}>by Malky Shapiro</div>
            </div>
          </div>
          <nav className="flex flex-wrap justify-center gap-5 text-sm font-semibold" style={{ color: "rgba(255,255,255,0.60)" }}>
            <Link href="/#programs" className="hover:text-white transition">Programs</Link>
            <Link href="/#process" className="hover:text-white transition">How it Works</Link>
            <Link href="/#contact" className="hover:text-white transition">Contact</Link>
          </nav>
          <div className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.35)" }}>
            © {new Date().getFullYear()} Rengini Method
          </div>
        </div>
      </footer>
    </div>
  );
}
