"use client";

/**
 * Client-side motion primitives that reproduce the original site's
 * Elementor behaviours:
 *   • <Reveal>   — "Entrance animation" (plays once when scrolled into view)
 *   • <Counter>  — counter widget (counts up over 2s when visible)
 *   • <MotionFx> — "Motion effects › Scrolling" (translate X/Y tied to scroll)
 *   • <StickyHeader> — sticky header that changes once scrolled past 100px
 */

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ElementType,
  type ReactNode,
} from "react";

export type EntranceAnim =
  | "fadeIn"
  | "fadeInUp"
  | "fadeInDown"
  | "fadeInLeft"
  | "fadeInRight"
  | "slideInUp"
  | "bounceIn"
  | "bounceInUp"
  | "bounceInLeft"
  | "bounceInRight";

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Fires once, the first time the element enters the viewport (Elementor uses a 0 threshold waypoint). */
function useInView<T extends Element>() {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
      setInView(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          io.disconnect();
        }
      },
      { threshold: 0, rootMargin: "0px 0px -10% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, inView] as const;
}

export function Reveal({
  anim,
  delay = 0,
  as: Tag = "div",
  className = "",
  style,
  children,
}: {
  anim: EntranceAnim;
  delay?: number;
  as?: ElementType;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const [ref, inView] = useInView<HTMLElement>();
  const cls = inView ? `rs-animated rs-${anim}` : "rs-invisible";
  return (
    <Tag
      ref={ref}
      className={`${cls} ${className}`}
      data-anim={anim}
      data-delay={delay || undefined}
      style={{ ...style, animationDelay: delay ? `${delay}ms` : undefined }}
    >
      {children}
    </Tag>
  );
}

export function Counter({
  to,
  prefix = "",
  suffix = "",
  duration = 2000,
  className = "",
}: {
  to: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  className?: string;
}) {
  const [ref, inView] = useInView<HTMLSpanElement>();
  const [val, setVal] = useState(0);
  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion()) {
      setVal(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // jQuery "swing" easing, which Elementor's counter uses
      const eased = 0.5 - Math.cos(t * Math.PI) / 2;
      setVal(Math.round(to * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, to, duration]);
  return (
    <span ref={ref} className={className} data-count={to} data-prefix={prefix} data-suffix={suffix}>
      {prefix}
      {val.toLocaleString("en-US")}
      {suffix}
    </span>
  );
}

/**
 * Elementor scrolling motion effect. `progress` is 0 when the element's top
 * enters the bottom of the viewport and 100 when its bottom leaves the top;
 * the offset is (progress − 50) × speed px, so speed 2 travels ±100px.
 */
export function MotionFx({
  axis,
  speed,
  direction = "positive",
  rotate = 0,
  className = "",
  style,
  children,
}: {
  axis: "x" | "y";
  speed: number;
  direction?: "positive" | "negative";
  rotate?: number;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const progress = Math.max(0, Math.min(100, ((vh - r.top) / (vh + r.height)) * 100));
      // Elementor's default Y direction is "up": the element rises as you scroll.
      let p = axis === "y" ? 100 - progress : progress;
      if (direction === "negative") p = 100 - p;
      const offset = +((p - 50) * speed).toFixed(2);
      const t = axis === "x" ? `translateX(${offset}px)` : `translateY(${offset}px)`;
      el.style.transform = `${t} rotate(${rotate}deg)`;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [axis, speed, direction, rotate]);
  return (
    <div
      ref={ref}
      className={`rs-motion ${className}`}
      data-mfx={`${axis}|${speed}|${direction}|${rotate}`}
      style={{ ...style, transform: `rotate(${rotate}deg)`, willChange: "transform" }}
    >
      {children}
    </div>
  );
}

export function StickyHeader({ children }: { children: ReactNode }) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 100); // sticky_effects_offset: 100
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return <header className={`rs-header ${stuck ? "is-stuck" : ""}`}>{children}</header>;
}
