import { db } from "@/db";
import { leads, enrollments, appointments, pageViews } from "@/db/schema";
import { gte } from "drizzle-orm";
import { format } from "date-fns";
import Link from "next/link";
import TopNav from "../parts/TopNav";
import TrafficCharts from "./TrafficCharts";
import { requirePageUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

const RANGE_OPTIONS = [7, 30, 90, 180, 365] as const;
const DEFAULT_RANGE_DAYS = 30;

function groupByDay(dates: Date[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const d of dates) {
    const key = format(d, "MMM d");
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

function groupByMonth(dates: Date[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const d of dates) {
    const key = format(d, "MMM yyyy");
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

export default async function TrafficPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePageUser();
  const sp = await searchParams;
  const rangeParam = Number(Array.isArray(sp.range) ? sp.range[0] : sp.range);
  const rangeDays = (RANGE_OPTIONS as readonly number[]).includes(rangeParam)
    ? rangeParam
    : DEFAULT_RANGE_DAYS;

  const now = new Date();
  const twelveMonthsAgo = new Date(now.getFullYear() - 1, now.getMonth(), 1);
  const rangeStart = new Date(now);
  rangeStart.setDate(rangeStart.getDate() - rangeDays);

  const [allLeads, recentEnrollments, recentAppointments, recentViews] =
    await Promise.all([
      db
        .select({ createdAt: leads.createdAt, referralSource: leads.referralSource })
        .from(leads),
      db
        .select({ createdAt: enrollments.createdAt })
        .from(enrollments)
        .where(gte(enrollments.createdAt, twelveMonthsAgo)),
      db
        .select({ startsAt: appointments.startsAt })
        .from(appointments)
        .where(gte(appointments.startsAt, twelveMonthsAgo)),
      db
        .select({ createdAt: pageViews.createdAt, path: pageViews.path, referrerDomain: pageViews.referrerDomain })
        .from(pageViews)
        .where(gte(pageViews.createdAt, rangeStart)),
    ]);

  // ── Business metrics (12 months) ─────────────────────────────────────────
  const monthLabels: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    monthLabels.push(format(d, "MMM yyyy"));
  }

  const recentLeads = allLeads.filter(
    (l) => new Date(l.createdAt) >= twelveMonthsAgo,
  );
  const leadsMap = groupByMonth(recentLeads.map((l) => new Date(l.createdAt)));
  const enrollmentsMap = groupByMonth(
    recentEnrollments.map((e) => new Date(e.createdAt)),
  );
  const appointmentsMap = groupByMonth(
    recentAppointments.map((a) => new Date(a.startsAt)),
  );

  const businessChartData = monthLabels.map((m) => ({
    month: m,
    leads: leadsMap.get(m) ?? 0,
    enrollments: enrollmentsMap.get(m) ?? 0,
    appointments: appointmentsMap.get(m) ?? 0,
  }));

  // Referral source breakdown (all-time leads)
  const referrerMap = new Map<string, number>();
  for (const lead of allLeads) {
    const src = lead.referralSource?.trim() || "Unknown";
    referrerMap.set(src, (referrerMap.get(src) ?? 0) + 1);
  }
  const totalLeads = allLeads.length;
  const leadReferrers = [...referrerMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([source, count]) => ({
      source,
      count,
      pct: totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0,
    }));

  // ── Web traffic metrics (selected range) ─────────────────────────────────
  const dayLabels: string[] = [];
  for (let i = rangeDays - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    dayLabels.push(format(d, "MMM d"));
  }

  const viewDates = recentViews.map((v) => new Date(v.createdAt));
  const viewsByDay = groupByDay(viewDates);
  const pageViewChartData = dayLabels.map((d) => ({
    day: d,
    views: viewsByDay.get(d) ?? 0,
  }));

  // Top pages
  const pathMap = new Map<string, number>();
  for (const v of recentViews) {
    const p = v.path || "/";
    pathMap.set(p, (pathMap.get(p) ?? 0) + 1);
  }
  const topPages = [...pathMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([path, views]) => ({ path, views }));

  // Web referrer domains
  const webReferrerMap = new Map<string, number>();
  for (const v of recentViews) {
    if (!v.referrerDomain) continue;
    webReferrerMap.set(v.referrerDomain, (webReferrerMap.get(v.referrerDomain) ?? 0) + 1);
  }
  const totalReferredViews = [...webReferrerMap.values()].reduce((s, n) => s + n, 0);
  const webReferrers = [...webReferrerMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([domain, views]) => ({
      domain,
      views,
      pct: totalReferredViews > 0 ? Math.round((views / totalReferredViews) * 100) : 0,
    }));

  // Summary stats
  const thisMonth = format(now, "MMM yyyy");
  const leadsThisMonth = leadsMap.get(thisMonth) ?? 0;
  const enrollmentsThisMonth = enrollmentsMap.get(thisMonth) ?? 0;
  const totalViewsInRange = recentViews.length;
  const directViews = recentViews.filter((v) => !v.referrerDomain).length;
  const rangeLabel = rangeDays === 1 ? "last day" : `last ${rangeDays} days`;

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <TopNav />

      <div className="mx-auto max-w-5xl space-y-10">
        {/* ── Web Traffic section ───────────────────────────────────────── */}
        <section>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
                Website traffic
              </h1>
              <p className="mt-1 text-sm font-medium" style={{ color: "var(--muted)" }}>
                Page views and referrers — {rangeLabel}
              </p>
            </div>

            <div
              className="flex w-full flex-wrap items-center gap-1 rounded-2xl border p-1 shadow-sm sm:w-auto"
              style={{ borderColor: "var(--border)", background: "#fff" }}
            >
              {RANGE_OPTIONS.map((d) => {
                const active = d === rangeDays;
                return (
                  <Link
                    key={d}
                    href={`/admin/traffic?range=${d}`}
                    className="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:flex-none"
                    style={
                      active
                        ? { background: "var(--brand-navy)", color: "#fff" }
                        : { color: "var(--muted)" }
                    }
                  >
                    {d}d
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: "Total page views", value: totalViewsInRange },
              { label: "Direct visits", value: directViews },
              { label: "Referred visits", value: totalReferredViews },
              { label: "Unique pages", value: topPages.length },
            ].map(({ label, value }) => (
              <div
                key={label}
                className="rounded-2xl p-4 shadow-sm"
                style={{ background: "#fff", border: "1.5px solid var(--border)" }}
              >
                <div className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
                  {value}
                </div>
                <div className="mt-1 text-xs font-medium" style={{ color: "var(--muted)" }}>
                  {label}
                </div>
              </div>
            ))}
          </div>

          <TrafficCharts
            rangeDays={rangeDays}
            pageViewChartData={pageViewChartData}
            topPages={topPages}
            webReferrers={webReferrers}
            businessChartData={businessChartData}
            leadReferrers={leadReferrers}
            totalLeads={totalLeads}
            businessStats={[
              { label: "Total leads", value: totalLeads },
              { label: "Leads this month", value: leadsThisMonth },
              { label: "Enrollments (12 mo)", value: recentEnrollments.length },
              { label: "Enrollments this month", value: enrollmentsThisMonth },
            ]}
          />
        </section>
      </div>
    </div>
  );
}
