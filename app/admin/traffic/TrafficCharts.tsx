"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

type PageViewPoint = { day: string; views: number };
type BusinessPoint = { month: string; leads: number; enrollments: number; appointments: number };
type TopPage = { path: string; views: number };
type WebReferrer = { domain: string; views: number; pct: number };
type LeadReferrer = { source: string; count: number; pct: number };
type Stat = { label: string; value: number };

interface Props {
  rangeDays: number;
  pageViewChartData: PageViewPoint[];
  topPages: TopPage[];
  webReferrers: WebReferrer[];
  businessChartData: BusinessPoint[];
  leadReferrers: LeadReferrer[];
  totalLeads: number;
  businessStats: Stat[];
}

const tooltipStyle = {
  borderRadius: "12px",
  border: "1.5px solid #e5e7eb",
  fontSize: "12px",
  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
};

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-1 text-base font-bold" style={{ color: "var(--brand-navy)" }}>
      {children}
    </h2>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="rounded-2xl p-6 shadow-sm"
      style={{ background: "#fff", border: "1.5px solid var(--border)" }}
    >
      {children}
    </div>
  );
}

export default function TrafficCharts({
  rangeDays,
  pageViewChartData,
  topPages,
  webReferrers,
  businessChartData,
  leadReferrers,
  totalLeads,
  businessStats,
}: Props) {
  const hasViews = pageViewChartData.some((d) => d.views > 0);
  const maxTopPageViews = topPages[0]?.views ?? 1;
  const rangeLabel = rangeDays === 1 ? "Last day" : `Last ${rangeDays} days`;
  // Keep roughly 12-15 x-axis ticks regardless of the selected range.
  const tickInterval = Math.max(0, Math.ceil(pageViewChartData.length / 14) - 1);

  return (
    <div className="space-y-6">
      {/* Page views over time */}
      <Card>
        <SectionTitle>Page views per day</SectionTitle>
        <p className="mb-5 text-xs" style={{ color: "var(--muted)" }}>
          {rangeLabel}
        </p>
        {!hasViews ? (
          <EmptyState message="No page views recorded yet. Tracking starts now." />
        ) : (
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={pageViewChartData} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
              <XAxis
                dataKey="day"
                tick={{ fontSize: 10, fill: "#9ca3af" }}
                tickLine={false}
                axisLine={{ stroke: "#e5e7eb" }}
                interval={tickInterval}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#9ca3af" }}
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="views"
                name="Page views"
                stroke="#6EC1E4"
                strokeWidth={2.5}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </Card>

      {/* Top pages + Web referrers side by side on wide screens */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Top pages */}
        <div
          className="rounded-2xl overflow-hidden shadow-sm"
          style={{ border: "1.5px solid var(--border)" }}
        >
          <div className="px-5 py-4" style={{ background: "var(--brand-navy)" }}>
            <h2 className="text-sm font-bold text-white">Top pages</h2>
            <p className="mt-0.5 text-xs text-white/60">{rangeLabel}</p>
          </div>
          {topPages.length === 0 ? (
            <div className="p-8 text-center" style={{ background: "#fff" }}>
              <EmptyState message="No data yet." />
            </div>
          ) : (
            <table className="w-full text-sm" style={{ background: "#fff" }}>
              <tbody>
                {topPages.map((p, i) => (
                  <tr
                    key={p.path}
                    style={{
                      borderBottom: i < topPages.length - 1 ? "1px solid var(--border)" : "none",
                    }}
                  >
                    <td className="px-5 py-3 font-mono text-xs" style={{ color: "var(--brand-navy)" }}>
                      {p.path}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div
                          className="h-1.5 w-16 overflow-hidden rounded-full"
                          style={{ background: "#f3f4f6" }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.round((p.views / maxTopPageViews) * 100)}%`,
                              background: "var(--brand-teal)",
                            }}
                          />
                        </div>
                        <span
                          className="w-6 text-right text-xs font-bold tabular-nums"
                          style={{ color: "var(--brand-navy)" }}
                        >
                          {p.views}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Web referrers */}
        <div
          className="rounded-2xl overflow-hidden shadow-sm"
          style={{ border: "1.5px solid var(--border)" }}
        >
          <div className="px-5 py-4" style={{ background: "var(--brand-navy)" }}>
            <h2 className="text-sm font-bold text-white">Traffic referrers</h2>
            <p className="mt-0.5 text-xs text-white/60">Domains sending visitors — {rangeLabel.toLowerCase()}</p>
          </div>
          {webReferrers.length === 0 ? (
            <div className="p-8 text-center" style={{ background: "#fff" }}>
              <EmptyState message="No referred traffic yet." />
            </div>
          ) : (
            <table className="w-full text-sm" style={{ background: "#fff" }}>
              <tbody>
                {webReferrers.map((r, i) => (
                  <tr
                    key={r.domain}
                    style={{
                      borderBottom: i < webReferrers.length - 1 ? "1px solid var(--border)" : "none",
                    }}
                  >
                    <td className="px-5 py-3 font-medium" style={{ color: "var(--brand-navy)" }}>
                      {r.domain}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <div
                          className="h-1.5 w-16 overflow-hidden rounded-full"
                          style={{ background: "#f3f4f6" }}
                        >
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${r.pct}%`, background: "var(--brand-gold)" }}
                          />
                        </div>
                        <span
                          className="w-6 text-right text-xs font-bold tabular-nums"
                          style={{ color: "var(--brand-navy)" }}
                        >
                          {r.views}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Divider */}
      <div className="my-4 border-t" style={{ borderColor: "var(--border)" }} />

      {/* ── Business metrics ───────────────────────────────────────────── */}
      <div>
        <h2 className="mb-1 text-xl font-black" style={{ color: "var(--brand-navy)" }}>
          Business activity
        </h2>
        <p className="mb-5 text-sm font-medium" style={{ color: "var(--muted)" }}>
          Lead &amp; enrollment activity — last 12 months
        </p>

        {/* Business stat cards */}
        <div className="mb-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {businessStats.map(({ label, value }) => (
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
      </div>

      {/* Leads & Enrollments chart */}
      <Card>
        <SectionTitle>Leads &amp; enrollments</SectionTitle>
        <p className="mb-5 text-xs" style={{ color: "var(--muted)" }}>
          Monthly new leads and enrollments over the last 12 months
        </p>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={businessChartData} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "#9ca3af" }}
              tickLine={false}
              axisLine={{ stroke: "#e5e7eb" }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#9ca3af" }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "12px" }} />
            <Line
              type="monotone"
              dataKey="leads"
              name="Leads"
              stroke="#e8a830"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#e8a830" }}
              activeDot={{ r: 5 }}
            />
            <Line
              type="monotone"
              dataKey="enrollments"
              name="Enrollments"
              stroke="#1a3d6b"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#1a3d6b" }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      {/* Appointments chart */}
      <Card>
        <SectionTitle>Appointments scheduled</SectionTitle>
        <p className="mb-5 text-xs" style={{ color: "var(--muted)" }}>
          Monthly appointment volume over the last 12 months
        </p>
        <ResponsiveContainer width="100%" height={240}>
          <LineChart data={businessChartData} margin={{ top: 4, right: 16, left: -16, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6" />
            <XAxis
              dataKey="month"
              tick={{ fontSize: 11, fill: "#9ca3af" }}
              tickLine={false}
              axisLine={{ stroke: "#e5e7eb" }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#9ca3af" }}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
            />
            <Tooltip contentStyle={tooltipStyle} />
            <Line
              type="monotone"
              dataKey="appointments"
              name="Appointments"
              stroke="#6EC1E4"
              strokeWidth={2.5}
              dot={{ r: 3, fill: "#6EC1E4" }}
              activeDot={{ r: 5 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      {/* Lead referral sources */}
      <div
        className="rounded-2xl overflow-hidden shadow-sm"
        style={{ border: "1.5px solid var(--border)" }}
      >
        <div className="px-6 py-4" style={{ background: "var(--brand-navy)" }}>
          <h2 className="text-base font-bold text-white">Lead referral sources</h2>
          <p className="mt-0.5 text-xs text-white/60">
            How {totalLeads} lead{totalLeads !== 1 ? "s" : ""} heard about you (all time)
          </p>
        </div>

        {leadReferrers.length === 0 ? (
          <div className="p-12 text-center" style={{ background: "#fff" }}>
            <EmptyState message="No leads yet." />
          </div>
        ) : (
          <table className="w-full text-sm" style={{ background: "#fff" }}>
            <thead>
              <tr style={{ borderBottom: "1.5px solid var(--border)" }}>
                <th className="px-6 py-3 text-left text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                  Source
                </th>
                <th className="px-6 py-3 text-right text-xs font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                  Leads
                </th>
                <th className="hidden px-6 py-3 text-left text-xs font-bold uppercase tracking-wider sm:table-cell" style={{ color: "var(--muted)" }}>
                  Share
                </th>
              </tr>
            </thead>
            <tbody>
              {leadReferrers.map((r, i) => (
                <tr
                  key={r.source}
                  style={{
                    borderBottom: i < leadReferrers.length - 1 ? "1px solid var(--border)" : "none",
                  }}
                >
                  <td className="px-6 py-3.5 font-semibold" style={{ color: "var(--brand-navy)" }}>
                    {r.source}
                  </td>
                  <td className="px-6 py-3.5 text-right font-bold tabular-nums" style={{ color: "var(--brand-navy)" }}>
                    {r.count}
                  </td>
                  <td className="hidden px-6 py-3.5 sm:table-cell">
                    <div className="flex items-center gap-3">
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full"
                        style={{ background: "#f3f4f6" }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${r.pct}%`, background: "var(--brand-gold)" }}
                        />
                      </div>
                      <span
                        className="w-8 text-right text-xs font-medium tabular-nums"
                        style={{ color: "var(--muted)" }}
                      >
                        {r.pct}%
                      </span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <p className="py-6 text-center text-sm font-medium" style={{ color: "var(--muted)" }}>
      {message}
    </p>
  );
}
