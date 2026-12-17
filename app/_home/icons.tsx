/*
 * Hand-drawn icon set for the homepage, in the page's navy (#003566) and gold (#bc970f).
 *  • Badge icons — small flat illustrations that float on the card corners
 *    (the original site uses 3D clip-art in the same spot).
 *  • Line icons — thin navy outlines for the benefit cards
 *    (the original uses animated line icons there).
 */

const NAVY = "#003566";
const NAVY_LT = "#2b5d8f";
const GOLD = "#bc970f";
const GOLD_LT = "#e2c45a";
const CREAM = "#fbf6ea";
const PAGE = "#ffffff";

/* ── Badge illustrations (viewBox 96×96) ─────────────────────────── */

const StrugglingReader = () => (
  <svg viewBox="0 0 96 96" aria-hidden="true">
    <ellipse cx="48" cy="84" rx="34" ry="5" fill="#000" opacity=".08" />
    {/* open book */}
    <path d="M10 34c12-4 26-3 38 4v42c-12-7-26-8-38-4z" fill={NAVY} />
    <path d="M86 34c-12-4-26-3-38 4v42c12-7 26-8 38-4z" fill={NAVY_LT} />
    <path d="M14 33c11-3 23-2 34 5v38c-11-6-23-7-34-4z" fill={PAGE} />
    <path d="M82 33c-11-3-23-2-34 5v38c11-6 23-7 34-4z" fill={CREAM} />
    <path d="M20 44c7-1.5 14-1 21 2M20 52c7-1.5 14-1 21 2M20 60c7-1.5 14-1 21 2" stroke="#c9d3df" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M55 46c7-3 14-3.5 21-2M55 54c7-3 14-3.5 21-2M55 62c7-3 14-3.5 21-2" stroke="#d9ccaa" strokeWidth="2.4" strokeLinecap="round" />
    {/* confusion marks */}
    <path d="M56 12c0-5 8-5 8 0 0 4-4 4-4 8" stroke={GOLD} strokeWidth="4" strokeLinecap="round" fill="none" />
    <circle cx="60" cy="26" r="2.4" fill={GOLD} />
    <path d="M34 16l4 7M28 22l7 3M44 12l1 8" stroke={GOLD_LT} strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const AlephBetBlocks = () => (
  <svg viewBox="0 0 96 96" aria-hidden="true">
    <ellipse cx="48" cy="86" rx="36" ry="5" fill="#000" opacity=".08" />
    {/* left block */}
    <path d="M10 50l22-8 22 8v28l-22 8-22-8z" fill={NAVY} />
    <path d="M10 50l22 8v28l-22-8z" fill={NAVY_LT} />
    <path d="M32 58l22-8v28l-22 8z" fill={NAVY} />
    <path d="M10 50l22-8 22 8-22 8z" fill="#4a7bb0" />
    <text x="42" y="76" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">א</text>
    {/* right block, stacked */}
    <path d="M44 22l20-7 20 7v26l-20 7-20-7z" fill={GOLD} />
    <path d="M44 22l20 7v26l-20-7z" fill="#a3820b" />
    <path d="M44 22l20-7 20 7-20 7z" fill={GOLD_LT} />
    <text x="74" y="48" textAnchor="middle" fontSize="18" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">ב</text>
  </svg>
);

const QuestionBubble = () => (
  <svg viewBox="0 0 96 96" aria-hidden="true">
    <ellipse cx="46" cy="88" rx="28" ry="4" fill="#000" opacity=".08" />
    <path d="M14 16h62a8 8 0 0 1 8 8v38a8 8 0 0 1-8 8H42l-16 14v-14H14a8 8 0 0 1-8-8V24a8 8 0 0 1 8-8z" fill={NAVY} />
    <path d="M14 16h62a8 8 0 0 1 8 8v6H6v-6a8 8 0 0 1 8-8z" fill="#fff" opacity=".08" />
    <path d="M36 34c0-9 18-9 18 0 0 7-9 7-9 14" stroke={GOLD_LT} strokeWidth="6" strokeLinecap="round" fill="none" />
    <circle cx="45" cy="58" r="3.8" fill={GOLD_LT} />
  </svg>
);

const BookWithStar = () => (
  <svg viewBox="0 0 96 96" aria-hidden="true">
    <ellipse cx="48" cy="88" rx="30" ry="4" fill="#000" opacity=".08" />
    <rect x="20" y="58" width="58" height="12" rx="3" fill={GOLD} />
    <rect x="24" y="60" width="50" height="8" rx="2" fill={CREAM} />
    <rect x="16" y="70" width="64" height="14" rx="3" fill={NAVY} />
    <rect x="20" y="72" width="56" height="10" rx="2" fill={PAGE} />
    <path d="M26 12h40a6 6 0 0 1 6 6v38H32a6 6 0 0 0-6 6z" fill={NAVY} />
    <path d="M26 62a6 6 0 0 1 6-6h40v6z" fill={CREAM} />
    <path d="M58 12h8v20l-4-3-4 3z" fill={GOLD} />
    <path d="M46 26l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z" fill={GOLD_LT} />
  </svg>
);

const PencilLetter = () => (
  <svg viewBox="0 0 96 96" aria-hidden="true">
    <ellipse cx="46" cy="88" rx="32" ry="4" fill="#000" opacity=".08" />
    {/* worksheet */}
    <rect x="8" y="40" width="52" height="42" rx="6" fill={PAGE} stroke="#d8e0ea" strokeWidth="2" />
    <text x="24" y="70" textAnchor="middle" fontSize="22" fontWeight="800" fill={NAVY} fontFamily="Arial, sans-serif">א</text>
    <path d="M38 58h14M38 66h10" stroke="#c9d3df" strokeWidth="2.6" strokeLinecap="round" />
    {/* pencil */}
    <g transform="rotate(40 62 40)">
      <rect x="56" y="4" width="14" height="54" rx="2" fill={GOLD} />
      <rect x="56" y="4" width="5" height="54" fill={GOLD_LT} />
      <rect x="56" y="0" width="14" height="8" rx="3" fill="#e88f9d" />
      <rect x="56" y="8" width="14" height="5" fill="#b8c2cf" />
      <path d="M56 58h14l-7 14z" fill="#f2d9b1" />
      <path d="M60.5 67h5l-2.5 5z" fill={NAVY} />
    </g>
  </svg>
);

const ChatBubbles = () => (
  <svg viewBox="0 0 96 96" aria-hidden="true">
    <ellipse cx="48" cy="88" rx="30" ry="4" fill="#000" opacity=".08" />
    <path d="M10 14h46a8 8 0 0 1 8 8v24a8 8 0 0 1-8 8H30l-12 10V54h-8a8 8 0 0 1-8-8V22a8 8 0 0 1 8-8z" fill={NAVY} />
    <circle cx="22" cy="34" r="4" fill="#fff" />
    <circle cx="34" cy="34" r="4" fill="#fff" />
    <circle cx="46" cy="34" r="4" fill="#fff" />
    <path d="M86 40H44a8 8 0 0 0-8 8v20a8 8 0 0 0 8 8h22l12 10V76h8a8 8 0 0 0 8-8V48a8 8 0 0 0-8-8z" fill={GOLD} />
    <circle cx="54" cy="58" r="3.6" fill="#fff" />
    <circle cx="65" cy="58" r="3.6" fill="#fff" />
    <circle cx="76" cy="58" r="3.6" fill="#fff" />
  </svg>
);

export const Seal = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 96 96" className={className} aria-hidden="true">
    <path d="M30 56l-8 34 14-8 8 12 6-30zM66 56l8 34-14-8-8 12-6-30z" fill={NAVY} />
    <path d="M48 6l7 5 9-1 4 8 8 4-1 9 5 7-5 7 1 9-8 4-4 8-9-1-7 5-7-5-9 1-4-8-8-4 1-9-5-7 5-7-1-9 8-4 4-8 9 1z" fill={GOLD} />
    <circle cx="48" cy="39" r="20" fill={GOLD_LT} />
    <path d="M38 39l7 7 13-14" stroke={NAVY} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

export const BADGES = {
  strugglingReader: StrugglingReader,
  alephBet: AlephBetBlocks,
  question: QuestionBubble,
  book: BookWithStar,
  pencil: PencilLetter,
  chat: ChatBubbles,
} as const;

export type BadgeName = keyof typeof BADGES;

/** Floating corner badge on a card. */
export function CardBadge({ name, side }: { name: BadgeName; side: "left" | "right" }) {
  const Icon = BADGES[name];
  return (
    <span className={`rs-card__icon rs-card__icon--art ${side === "right" ? "-right-3" : "-left-3"}`}>
      <Icon />
    </span>
  );
}

/* ── Line icons for the benefit cards (viewBox 48×48) ───────────── */

const line = { fill: "none", stroke: NAVY, strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

export const LINE_ICONS = {
  timer: (
    <svg viewBox="0 0 48 48" {...line}>
      <circle cx="24" cy="27" r="15" />
      <path d="M24 27V18M20 6h8M24 6v6M36 15l3-3" />
      <path d="M24 27l6 4" stroke={GOLD} />
    </svg>
  ),
  muscle: (
    <svg viewBox="0 0 48 48" {...line}>
      <path d="M6 24h4M38 24h4M14 24h20" />
      <rect x="10" y="15" width="6" height="18" rx="2" />
      <rect x="32" y="15" width="6" height="18" rx="2" />
      <path d="M21 10l3-4 3 4M21 38l3 4 3-4" stroke={GOLD} />
    </svg>
  ),
  learners: (
    <svg viewBox="0 0 48 48" {...line}>
      <circle cx="18" cy="19" r="10" />
      <circle cx="30" cy="19" r="10" />
      <circle cx="24" cy="30" r="10" stroke={GOLD} />
    </svg>
  ),
  steps: (
    <svg viewBox="0 0 48 48" {...line}>
      <path d="M6 40h36M8 40V32h10v8M18 40V24h10v16M28 40V14h10v26" />
      <path d="M10 22l8-8 6 4 10-10M30 8h4v4" stroke={GOLD} />
    </svg>
  ),
  partnership: (
    <svg viewBox="0 0 48 48" {...line}>
      <circle cx="16" cy="14" r="5" />
      <circle cx="32" cy="16" r="4" />
      <path d="M6 38c0-8 4-14 10-14s10 6 10 14M26 38c0-6 2-12 6-12s8 5 8 12" />
      <path d="M24 9c1.5-3 6-2.5 6 1 0 3-6 6-6 6s-6-3-6-6c0-3.5 4.5-4 6-1z" stroke={GOLD} transform="translate(0 -3)" />
    </svg>
  ),
  brain: (
    <svg viewBox="0 0 48 48" {...line}>
      <path d="M22 8c-4-2-9 1-9 5-4 1-6 6-3 9-3 3-1 9 3 9 0 5 5 8 9 6V8zM26 8c4-2 9 1 9 5 4 1 6 6 3 9 3 3 1 9-3 9 0 5-5 8-9 6V8z" />
      <path d="M17 18h5M26 24h5M17 28h5" stroke={GOLD} />
    </svg>
  ),
} as const;

export type LineIconName = keyof typeof LINE_ICONS;
