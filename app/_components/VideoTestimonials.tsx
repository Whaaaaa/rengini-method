"use client";

import { useEffect, useState } from "react";
import type { VideoTestimonial } from "./testimonialsData";

const programColors: Record<string, string> = {
  "Full Program":      "var(--brand-navy)",
  "Just Letters":      "var(--brand-gold)",
  "Code Method":       "#3b82f6",
  "Teacher Training":  "#7c3aed",
};

function PlayIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className="h-12 w-12 text-white drop-shadow-lg">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function VideoModal({ v, onClose }: { v: VideoTestimonial; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.80)" }}
      onClick={onClose}
    >
      <div
        className={`relative rounded-2xl overflow-hidden shadow-2xl ${
          v.orientation === "portrait" ? "" : "w-full max-w-3xl"
        }`}
        style={
          v.orientation === "portrait"
            ? { width: "min(22rem, calc(85vh * 9 / 16))" }
            : undefined
        }
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close video"
          className="absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-5 w-5">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* iframe */}
        <div className={`relative w-full ${v.orientation === "portrait" ? "aspect-[9/16]" : "aspect-video"}`}>
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${v.youtubeId}?autoplay=1&rel=0&modestbranding=1&iv_load_policy=3`}
            title={`Testimonial from ${v.name}`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>

        {/* Caption bar */}
        <div className="flex items-center justify-between bg-white px-4 py-3">
          <div>
            <div className="text-sm font-bold" style={{ color: "var(--brand-navy)" }}>{v.name}</div>
            <div className="text-xs" style={{ color: "var(--muted)" }}>{v.role}</div>
          </div>
          <span
            className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
            style={{ background: programColors[v.program] ?? "var(--brand-navy)" }}
          >
            {v.program}
          </span>
        </div>
      </div>
    </div>
  );
}

function VideoCard({ v, onPlay }: { v: VideoTestimonial; onPlay: () => void }) {
  const thumbUrl = v.thumbnailUrl
    ?? (v.youtubeId ? `https://img.youtube.com/vi/${v.youtubeId}/hqdefault.jpg` : null);

  return (
    <div
      className="card-program rounded-2xl overflow-hidden shadow-md"
      style={v.real ? { borderLeft: "4px solid var(--brand-teal)" } : undefined}
    >
      {/* Video area */}
      <div
        className="relative w-full aspect-video"
        style={{ background: "#0f2848" }}
      >
        <div className="relative flex h-full w-full items-center justify-center">
          {/* Thumbnail or placeholder */}
          {thumbUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={thumbUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div
              className="absolute inset-0 flex items-end justify-center pb-6"
              style={{
                background: "linear-gradient(135deg, var(--brand-navy-deep) 0%, var(--brand-navy-light) 100%)",
              }}
            >
              <div className="absolute inset-0 flex items-center justify-center gap-4 opacity-10 select-none">
                {["א","ב","ג","ד","ה"].map((l) => (
                  <span key={l} className="text-5xl font-bold text-white">{l}</span>
                ))}
              </div>
            </div>
          )}

          {/* Overlay gradient */}
          <div className="absolute inset-0" style={{ background: "rgba(15,40,72,0.45)" }} />

          {/* Play button */}
          <button
            onClick={() => { if (v.youtubeId) onPlay(); }}
            disabled={!v.youtubeId}
            aria-label={v.youtubeId ? `Play ${v.name}'s testimonial` : "Video coming soon"}
            className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full transition-transform hover:scale-110 disabled:cursor-default"
            style={{
              background: v.youtubeId ? "var(--brand-gold)" : "rgba(255,255,255,0.25)",
              boxShadow: v.youtubeId ? "0 4px 24px rgba(232,168,48,0.6)" : "none",
            }}
          >
            {v.youtubeId ? (
              <PlayIcon />
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-8 w-8 text-white/70">
                <rect x="3" y="3" width="18" height="18" rx="3" />
                <path strokeLinecap="round" d="M9 12h6M12 9v6" />
              </svg>
            )}
          </button>

          {!v.youtubeId && (
            <span
              className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full px-3 py-1 text-xs font-semibold text-white"
              style={{ background: "rgba(0,0,0,0.45)" }}
            >
              Coming soon
            </span>
          )}
        </div>
      </div>

      {/* Card body */}
      <div className="p-4">
        {v.real && (
          <span
            className="mb-2 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide"
            style={{ background: "rgba(110,193,228,0.15)", color: "var(--brand-teal)" }}
          >
            <svg viewBox="0 0 16 16" fill="currentColor" className="h-3 w-3">
              <path fillRule="evenodd" d="M8 1.5a6.5 6.5 0 100 13 6.5 6.5 0 000-13zM0 8a8 8 0 1116 0A8 8 0 010 8zm11.78-2.72a.75.75 0 00-1.06-1.06L7 7.94 5.28 6.22a.75.75 0 00-1.06 1.06l2.25 2.25a.75.75 0 001.06 0l4.25-4.25z" clipRule="evenodd" />
            </svg>
            Verified review
          </span>
        )}
        <p className="text-sm font-semibold leading-snug" style={{ color: "var(--brand-navy)" }}>
          {v.caption}
        </p>
        <div className="mt-3 flex items-center justify-between">
          <div>
            <div className="text-sm font-bold" style={{ color: "var(--brand-navy)" }}>{v.name}</div>
            <div className="text-xs" style={{ color: "var(--muted)" }}>{v.role}</div>
          </div>
          <span
            className="rounded-full px-2.5 py-1 text-[11px] font-semibold text-white"
            style={{ background: programColors[v.program] ?? "var(--brand-navy)" }}
          >
            {v.program}
          </span>
        </div>
      </div>
    </div>
  );
}

export default function VideoTestimonials({ videos }: { videos: VideoTestimonial[] }) {
  const [activeVideo, setActiveVideo] = useState<VideoTestimonial | null>(null);

  return (
    <>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((v) => (
          <VideoCard key={v.id} v={v} onPlay={() => setActiveVideo(v)} />
        ))}
      </div>

      {activeVideo && (
        <VideoModal v={activeVideo} onClose={() => setActiveVideo(null)} />
      )}
    </>
  );
}
