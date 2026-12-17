// Server component — no interactivity needed, pure display.

const fmt = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

function normalizeProgramType(raw?: string | null): string {
  if (!raw) return "Unknown";
  if (raw === "FULL") return "Full Program";
  if (raw === "LETTERS") return "Just Letters";
  if (raw === "CODE_METHOD") return "Code Method";
  return raw
    .toLowerCase()
    .split(/[_\s]+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

function normalizePaymentMethod(raw?: string | null): string {
  if (!raw) return "";
  if (raw === "CREDIT_CARD") return "Credit Card";
  return raw
    .toLowerCase()
    .split(/[_\s]+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

export type FinancialInvoice = {
  id: number;
  amountCents: number;
  programType: string;
  isPaid: boolean;
  paymentMethod: string | null;
  createdAt: string; // ISO string
  notes: string | null;
  paymentPlanId: number | null;
};

export type FinancialInstallment = {
  id: number;
  installmentNumber: number;
  amountCents: number;
  dueDate: string;
  status: string;
  isPaid: boolean;
  paymentMethod: string | null;
  paidAt: string | null;
};

export type FinancialPlan = {
  id: number;
  programType: string;
  totalAmountCents: number;
  numberOfInstallments: number;
  startDate: string;
  endDate: string;
  notes: string | null;
  installments: FinancialInstallment[];
};

export default function FinancialSummary({
  invoices,
  plans,
}: {
  invoices: FinancialInvoice[];
  plans: FinancialPlan[];
}) {
  const totalBilledCents = invoices.reduce((s, i) => s + i.amountCents, 0);
  const totalPaidCents = invoices
    .filter((i) => i.isPaid)
    .reduce((s, i) => s + i.amountCents, 0);
  const outstandingCents = totalBilledCents - totalPaidCents;
  const paidCount = invoices.filter((i) => i.isPaid).length;

  const allInstallments = plans.flatMap((p) => p.installments);
  const overdueInstallments = allInstallments.filter(
    (i) => i.status === "OVERDUE" && !i.isPaid,
  );

  return (
    <section className="rounded-2xl border bg-white/80 p-4 shadow-sm space-y-5">
      <h2 className="text-sm font-semibold text-neutral-900">
        Financial Summary
      </h2>

      {/* Top-line stats */}
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Total Billed" value={fmt.format(totalBilledCents / 100)} />
        <Stat
          label="Total Paid"
          value={fmt.format(totalPaidCents / 100)}
          color="green"
        />
        <Stat
          label="Outstanding"
          value={fmt.format(outstandingCents / 100)}
          color={outstandingCents > 0 ? "red" : "neutral"}
        />
      </div>

      {/* Overdue alert */}
      {overdueInstallments.length > 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
          ⚠ {overdueInstallments.length} overdue installment
          {overdueInstallments.length > 1 ? "s" : ""}
        </div>
      )}

      {/* Invoices */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-neutral-400">
            Invoices ({invoices.length})
          </h3>
          {invoices.length > 0 && (
            <span className="text-[11px] text-neutral-400">
              {paidCount} of {invoices.length} paid
            </span>
          )}
        </div>

        {invoices.length === 0 ? (
          <p className="text-xs text-neutral-400">No invoices yet.</p>
        ) : (
          <ul className="space-y-1.5">
            {invoices.map((inv) => {
              const method = normalizePaymentMethod(inv.paymentMethod);
              const dateStr = new Date(inv.createdAt).toLocaleDateString(
                "en-US",
                { month: "short", day: "numeric", year: "numeric" },
              );
              return (
                <li
                  key={inv.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-neutral-100 bg-neutral-50/80 px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-xs font-semibold text-neutral-900">
                        {fmt.format(inv.amountCents / 100)}
                      </span>
                      <span className="truncate text-[11px] text-neutral-500">
                        {normalizeProgramType(inv.programType)}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-neutral-400">
                      {dateStr}
                      {method ? ` · ${method}` : ""}
                      {inv.paymentPlanId ? " · via payment plan" : ""}
                      {inv.notes ? ` · ${inv.notes}` : ""}
                    </div>
                  </div>
                  <span
                    className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      inv.isPaid
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-neutral-100 text-neutral-600"
                    }`}
                  >
                    {inv.isPaid ? "Paid" : "Unpaid"}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Payment Plans */}
      {plans.length > 0 && (
        <div>
          <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-neutral-400">
            Payment Plans ({plans.length})
          </h3>
          <div className="space-y-3">
            {plans.map((plan) => {
              const paid = plan.installments.filter((i) => i.isPaid).length;
              const total = plan.installments.length;
              const pct = total > 0 ? (paid / total) * 100 : 0;

              return (
                <div
                  key={plan.id}
                  className="rounded-lg border border-neutral-100 bg-neutral-50/80 px-3 py-2.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-neutral-900">
                      {normalizeProgramType(plan.programType)}
                    </span>
                    <span className="text-neutral-500">
                      {fmt.format(plan.totalAmountCents / 100)} · {paid}/{total}{" "}
                      paid
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* Installment rows */}
                  <div className="space-y-1">
                    {plan.installments.map((inst) => {
                      const due = new Date(
                        inst.dueDate + "T00:00:00",
                      ).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                      });
                      return (
                        <div
                          key={inst.id}
                          className="flex items-center justify-between text-[11px]"
                        >
                          <span className="text-neutral-500">
                            #{inst.installmentNumber} · {due}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-neutral-700">
                              {fmt.format(inst.amountCents / 100)}
                            </span>
                            <span
                              className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                                inst.isPaid
                                  ? "bg-emerald-50 text-emerald-700"
                                  : inst.status === "OVERDUE"
                                    ? "bg-red-50 text-red-700"
                                    : inst.status === "SENT"
                                      ? "bg-blue-50 text-blue-700"
                                      : "bg-neutral-100 text-neutral-500"
                              }`}
                            >
                              {inst.isPaid
                                ? "Paid"
                                : inst.status.charAt(0) +
                                  inst.status.slice(1).toLowerCase()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {plan.notes && (
                    <p className="text-[11px] italic text-neutral-400">
                      {plan.notes}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function Stat({
  label,
  value,
  color = "neutral",
}: {
  label: string;
  value: string;
  color?: "green" | "red" | "neutral";
}) {
  const styles = {
    green: {
      wrap: "border-emerald-100 bg-emerald-50/60",
      val: "text-emerald-700",
      lbl: "text-emerald-500",
    },
    red: {
      wrap: "border-red-100 bg-red-50/60",
      val: "text-red-600",
      lbl: "text-red-400",
    },
    neutral: {
      wrap: "border-neutral-100 bg-neutral-50/60",
      val: "text-neutral-900",
      lbl: "text-neutral-400",
    },
  }[color];

  return (
    <div className={`rounded-xl border p-3 text-center ${styles.wrap}`}>
      <div className={`text-sm font-bold leading-tight ${styles.val}`}>
        {value}
      </div>
      <div className={`mt-0.5 text-[10px] font-medium ${styles.lbl}`}>
        {label}
      </div>
    </div>
  );
}
