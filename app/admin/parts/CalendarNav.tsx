// app/calendar/parts/CalendarNav.tsx
"use client";

import Link from "next/link";

type ViewMode = "month" | "week" | "day" | "list";

const VIEW_OPTIONS: { value: ViewMode; label: string }[] = [
  { value: "month", label: "Month" },
  { value: "week", label: "Week" },
  { value: "day", label: "Day" },
  { value: "list", label: "List" },
];

export default function CalendarNav({
  view,
  label,
  prevHref,
  nextHref,
  todayHref,
  monthViewHref,
  weekViewHref,
  dayViewHref,
  listViewHref,
}: {
  view: ViewMode;
  label: string;
  prevHref: string;
  nextHref: string;
  todayHref: string;
  monthViewHref: string;
  weekViewHref: string;
  dayViewHref: string;
  listViewHref: string;
}) {
  const viewHrefs: Record<ViewMode, string> = {
    month: monthViewHref,
    week: weekViewHref,
    day: dayViewHref,
    list: listViewHref,
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      {/* View mode toggle */}
      <div className="inline-flex items-center gap-0.5 rounded-full bg-neutral-50 p-1 shadow-sm ring-1 ring-neutral-200">
        {VIEW_OPTIONS.map((o) => (
          <Link
            key={o.value}
            href={viewHrefs[o.value]}
            className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
              view === o.value
                ? "bg-emerald-600 text-white"
                : "text-neutral-600 hover:bg-white"
            }`}
          >
            {o.label}
          </Link>
        ))}
      </div>

      {/* Prev / label / next / today */}
      <div className="inline-flex items-center gap-2 rounded-full bg-neutral-50 px-2 py-1 shadow-sm ring-1 ring-neutral-200">
        <Link
          href={prevHref}
          className="inline-flex items-center justify-center rounded-full border border-transparent bg-white px-2.5 py-1 text-xs font-medium text-neutral-600 transition hover:border-emerald-300 hover:text-emerald-700"
          aria-label="Previous"
        >
          ◀
        </Link>

        <div className="whitespace-nowrap rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-100">
          {label}
        </div>

        <Link
          href={nextHref}
          className="inline-flex items-center justify-center rounded-full border border-transparent bg-white px-2.5 py-1 text-xs font-medium text-neutral-600 transition hover:border-emerald-300 hover:text-emerald-700"
          aria-label="Next"
        >
          ▶
        </Link>

        <Link
          href={todayHref}
          className="ml-1 inline-flex items-center rounded-full border border-neutral-200 bg-white px-3 py-1 text-xs font-medium text-neutral-700 transition hover:border-emerald-300 hover:text-emerald-700"
          aria-label="Today"
          title="Jump to today"
        >
          Today
        </Link>
      </div>
    </div>
  );
}
