"use client";

import { Children, useCallback, useEffect, useState, type ReactNode } from "react";

/** Hero image carousel: 1 slide, fade effect, 1.8s autoplay, 0.5s transition, pause on hover. */
export function FadeCarousel({ children, interval = 1800, className = "" }: { children: ReactNode; interval?: number; className?: string }) {
  const slides = Children.toArray(children);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused || slides.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % slides.length), interval);
    return () => clearInterval(t);
  }, [paused, slides.length, interval]);
  return (
    <div className={`rs-fade ${className}`} data-fade={interval} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {slides.map((s, n) => (
        <div key={n} className={n === i ? "is-active" : ""} aria-hidden={n !== i}>
          {s}
        </div>
      ))}
    </div>
  );
}

function usePerView(perView: { base: number; md: number; lg: number }) {
  const [n, setN] = useState(perView.lg);
  useEffect(() => {
    const calc = () => setN(window.innerWidth >= 1024 ? perView.lg : window.innerWidth >= 768 ? perView.md : perView.base);
    calc();
    window.addEventListener("resize", calc);
    return () => window.removeEventListener("resize", calc);
  }, [perView.base, perView.md, perView.lg]);
  return n;
}

/** Sliding carousel with arrows (+ optional dots), infinite, autoplay, pause on hover — like Elementor's image/media carousels. */
export function SlideCarousel({
  children,
  perView,
  gap = 20,
  dots = false,
  autoplay = 5000,
}: {
  children: ReactNode;
  perView: { base: number; md: number; lg: number };
  gap?: number;
  dots?: boolean;
  autoplay?: number;
}) {
  const slides = Children.toArray(children);
  const view = usePerView(perView);
  const pages = Math.max(1, slides.length - view + 1);
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const go = useCallback((d: number) => setI((n) => (n + d + pages) % pages), [pages]);

  useEffect(() => {
    if (i >= pages) setI(0);
  }, [i, pages]);
  useEffect(() => {
    if (paused || !autoplay) return;
    const t = setInterval(() => go(1), autoplay);
    return () => clearInterval(t);
  }, [paused, autoplay, go]);

  const w = `calc((100% - ${(view - 1) * gap}px) / ${view})`;
  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      data-carousel={`${perView.base}|${perView.md}|${perView.lg}|${gap}|${autoplay}`}
    >
      <div className="relative px-10">
        <button type="button" className="rs-arrow left-0" onClick={() => go(-1)} aria-label="Previous">‹</button>
        <div className="overflow-hidden">
          <div className="rs-track" style={{ gap, transform: `translateX(calc(-${i} * (${w} + ${gap}px)))` }}>
            {slides.map((s, n) => (
              <div key={n} data-slide style={{ flex: `0 0 ${w}` }}>{s}</div>
            ))}
          </div>
        </div>
        <button type="button" className="rs-arrow right-0" onClick={() => go(1)} aria-label="Next">›</button>
      </div>
      {dots && pages > 1 && (
        <div className="rs-dots mt-4 flex justify-center gap-2.5">
          {Array.from({ length: pages }).map((_, n) => (
            <button key={n} type="button" className={n === i ? "is-active" : ""} onClick={() => setI(n)} aria-label={`Go to slide ${n + 1}`} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Video slide: placeholder thumbnail with the play ring; click swaps in the real YouTube player. */
export function VideoSlide({ youtubeId, name, caption, thumbnailUrl }: { youtubeId: string; name: string; caption: string; thumbnailUrl?: string }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div className="relative aspect-[16/10.5] overflow-hidden rounded-[40px]">
      {playing ? (
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0`}
          title={name}
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 grid h-full w-full place-items-center overflow-hidden bg-[#0b1b33]" data-yt={youtubeId} aria-label={`Play video: ${name}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={thumbnailUrl ?? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
            alt=""
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-105"
          />
          <span className="relative -mt-10 grid h-16 w-16 place-items-center rounded-full border-[3px] border-white/90 bg-black/35 text-white shadow-lg transition group-hover:scale-110">
            <svg viewBox="0 0 24 24" className="ml-1 h-6 w-6 fill-current"><path d="M8 5v14l11-7z" /></svg>
          </span>
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#003566]/90 via-[#003566]/60 to-transparent px-5 pb-4 pt-12 text-left text-white">
            <span className="block text-sm font-bold">{name}</span>
            <span className="line-clamp-2 text-xs font-normal opacity-90">{caption}</span>
          </span>
        </button>
      )}
    </div>
  );
}
