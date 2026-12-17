"use client";

import { useEffect, useRef, useState } from "react";

/**
 * "Read with ease in 90 days" — the program's defining promise, animated.
 * A road draws itself from Day 1 (start flag) to Day 90 (finish), a reader
 * travels along it from "frustrated and resentful" to "confident and relieved",
 * and the day counter runs. Plays when scrolled into view and replays every few seconds.
 * Reduced-motion visitors see the finished state.
 */

const PATH = "M60 330 C 160 330, 170 250, 250 245 S 360 280, 400 200 S 330 110, 420 85 S 520 70, 545 60";
const RUN_MS = 5200;
const PAUSE_MS = 2600;

export default function NinetyDays({ className = "" }: { className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const path = useRef<SVGPathElement>(null);
  const [t, setT] = useState(0);
  const [len, setLen] = useState(1000);

  useEffect(() => {
    if (path.current) setLen(path.current.getTotalLength());
  }, []);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setT(1);
      return;
    }
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let running = false;
    const run = () => {
      running = true;
      const start = performance.now();
      const tick = (now: number) => {
        const x = Math.min(1, (now - start) / RUN_MS);
        setT(1 - Math.pow(1 - x, 2.2)); // ease-out
        if (x < 1) raf = requestAnimationFrame(tick);
        else timer = setTimeout(run, PAUSE_MS);
      };
      raf = requestAnimationFrame(tick);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !running) run();
    }, { threshold: 0.35 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
    };
  }, []);

  const p = path.current;
  const dot = p && len ? p.getPointAtLength(len * t) : { x: 60, y: 330 };
  const day = Math.max(1, Math.round(1 + 89 * t));

  return (
    <div ref={wrap} className={`rs-90 ${className}`} role="img" aria-label="The 90-day journey: from frustrated and resentful on day 1 to confident and relieved on day 90.">
      <svg viewBox="0 0 600 400" className="rs-90__svg" aria-hidden="true">
        <defs>
          <linearGradient id="rs90road" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#6ec1e4" />
            <stop offset="1" stopColor="#bc970f" />
          </linearGradient>
        </defs>
        {/* the full road, faint */}
        <path d={PATH} fill="none" stroke="#dfe6ef" strokeWidth="30" strokeLinecap="round" />
        <path d={PATH} fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="10 12" strokeLinecap="round" opacity=".9" />
        {/* the travelled part */}
        <path
          ref={path}
          d={PATH}
          fill="none"
          stroke="url(#rs90road)"
          strokeWidth="16"
          strokeLinecap="round"
          strokeDasharray={len}
          strokeDashoffset={len * (1 - t)}
        />

        {/* start flag */}
        <g transform="translate(60 330)">
          <line x1="0" y1="0" x2="0" y2="-60" stroke="#003566" strokeWidth="4" />
          <path d="M0 -60 L38 -49 L0 -38 Z" fill="#6ec1e4" />
          <text x="-10" y="44" className="rs-90__lbl">FRUSTRATED AND RESENTFUL</text>
        </g>

        {/* finish */}
        <g transform="translate(545 60)" className={t >= 0.999 ? "is-on" : ""}>
          <circle r="34" className="rs-90__finish" />
          <text y="12" textAnchor="middle" fontSize="34">🏆</text>
          <text x="40" y="-48" textAnchor="end" className="rs-90__lbl rs-90__lbl--gold">CONFIDENT AND RELIEVED</text>
        </g>

        {/* the reader */}
        <g transform={`translate(${dot.x} ${dot.y})`}>
          <circle r="26" fill="#003566" />
          <text y="10" textAnchor="middle" fontSize="28">📖</text>
        </g>
      </svg>

      <div className="rs-90__foot">
        <span className="rs-90__day">Day <b>{day}</b> of 90</span>
      </div>
      <p className="rs-90__tag">A clear start. A clear finish. <span>Not open-ended tutoring.</span></p>
    </div>
  );
}
