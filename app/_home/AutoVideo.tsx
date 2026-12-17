"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * A YouTube testimonial that plays by itself, muted, as soon as it is on screen
 * (browsers only allow silent autoplay), with a "Tap for sound" button.
 * - `eager`: load right away (the hero); otherwise the player loads as it nears the viewport.
 * - It pauses when scrolled away and resumes when it comes back.
 * - Visitors who ask for reduced motion get a click-to-play poster instead.
 */
export default function AutoVideo({
  youtubeId,
  name,
  role,
  heading,
  eager = false,
  thumbnailUrl,
  className = "",
}: {
  youtubeId: string;
  name: string;
  role?: string;
  heading?: ReactNode;
  eager?: boolean;
  thumbnailUrl?: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [load, setLoad] = useState(eager);
  const [muted, setMuted] = useState(true);
  const [still, setStill] = useState(false); // reduced motion: wait for a click

  const send = (func: string) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args: [] }), "*");

  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      setLoad(false);
      return;
    }
    const el = box.current;
    if (!el) return;
    const near = new IntersectionObserver(([e]) => e.isIntersecting && setLoad(true), { rootMargin: "300px" });
    const seen = new IntersectionObserver(([e]) => send(e.isIntersecting ? "playVideo" : "pauseVideo"), { threshold: 0.25 });
    near.observe(el);
    seen.observe(el);
    return () => {
      near.disconnect();
      seen.disconnect();
    };
  }, []);

  const unmute = () => {
    if (still) {
      setStill(false);
      setMuted(false);
      setLoad(true);
      return;
    }
    send("unMute");
    send("playVideo");
    setMuted(false);
  };

  const params = new URLSearchParams({
    autoplay: "1",
    mute: still ? "0" : "1",
    loop: "1",
    playlist: youtubeId,
    playsinline: "1",
    rel: "0",
    modestbranding: "1",
    enablejsapi: "1",
  });

  return (
    <figure className={`rs-vid ${className}`}>
      {heading && <figcaption className="rs-vid__heading">{heading}</figcaption>}
      <div ref={box} className="rs-vid__frame">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={thumbnailUrl ?? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`} alt="" className="rs-vid__poster" />
        {load && (
          <iframe
            ref={frame}
            src={`https://www.youtube-nocookie.com/embed/${youtubeId}?${params}`}
            title={`${name}${role ? `, ${role}` : ""} — video testimonial`}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        )}
        {muted && (
          <button type="button" className="rs-vid__sound" onClick={unmute}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
              <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            {still ? "Play video" : "Tap for sound"}
          </button>
        )}
      </div>
      <div className="rs-vid__who">
        <b>{name}</b>
        {role && <span>{role}</span>}
      </div>
      <div className="rs-vid__cta">
        <a href="#contact" className="rs-vid__book">Book a consultation →</a>
        <a href="tel:+13236275497" className="rs-vid__phone">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.6a1 1 0 0 1-.25 1z" fill="currentColor" /></svg>
          323-627-5497
        </a>
      </div>
    </figure>
  );
}
