// lib/email/renderInvoiceEmail.ts

export type InvoiceEmailArgs = {
  parentName?: string;
  studentName: string;
  invoiceNumber: number;
  isPaid: boolean;
  amountCents: number;
  programLabel: string;
  notes?: string | null;
  sessions: { label: string; dateISO: string; startTime: string; endTime: string; timezone: string }[];

  isDigital?: boolean; // recorded classes — omit session schedule from email

  // NEW: optional installment context (omit for full invoices)
  installment?: {
    number: number;
    totalInstallments: number;
    dueDate: string; // YYYY-MM-DD or formatted
    planTotalCents: number;
    paidInstallments: number;
    remainingCents: number;
  };
};

export function renderInvoiceEmailHtml(args: InvoiceEmailArgs) {
  const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    args.amountCents / 100,
  );

  const brand = {
    primary: "#059669",
    accent: "#10b981",
    bg: "#f8fafc",
    text: "#0f172a",
    muted: "#64748b",
  };

  const greeting = args.parentName ? `Hi ${args.parentName},` : "Hi,";
  const inst = args.installment;
  const isInstallment = !!inst;

  // ── Headline ──
  let headline: string;
  if (args.isPaid) {
    headline = isInstallment
      ? `We've received your payment for installment ${inst!.number} of ${inst!.totalInstallments}. Thank you!`
      : `Your payment went through successfully and we are happy to welcome you to the journey towards success B"H!!!!`;
  } else {
    headline = isInstallment
      ? `Installment ${inst!.number} of ${inst!.totalInstallments} is now due. Please submit payment at your earliest convenience.`
      : `Your invoice is ready. Please submit payment at your earliest convenience.`;
  }

  const statusPill = args.isPaid
    ? `<span style="background:${brand.primary};color:#fff;padding:6px 10px;border-radius:999px;font-size:12px;font-weight:700">PAID</span>`
    : `<span style="background:${brand.accent};color:#fff;padding:6px 10px;border-radius:999px;font-size:12px;font-weight:700">UNPAID</span>`;

  // ── Session rows (only for full invoices) ──
  const rows = args.sessions
    .map(
      (s) => `
      <tr>
        <td style="padding:10px 12px;border-bottom:1px solid rgba(0,0,0,0.08)">
          <div style="font-weight:700;color:${brand.text}">${s.label} · ${s.dateISO}</div>
          <div style="font-size:12px;color:${brand.muted}">${s.startTime}–${s.endTime} (${s.timezone})</div>
        </td>
      </tr>
    `,
    )
    .join("");

  // ── Installment summary block ──
  const fmtMoney = (cents: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

  const installmentSummaryHtml = isInstallment
    ? `
    <div style="background:rgba(0,0,0,0.03);border:1px solid rgba(0,0,0,0.06);border-radius:14px;padding:12px;margin:12px 0">
      <div style="font-size:12px;color:${brand.muted};font-weight:700;margin-bottom:6px">Payment Plan Summary</div>
      <div style="font-size:13px;color:${brand.text};line-height:1.6">
        Installment <strong>${inst!.number} of ${inst!.totalInstallments}</strong>
        &nbsp;·&nbsp; Due: <strong>${inst!.dueDate}</strong><br/>
        ${inst!.paidInstallments} of ${inst!.totalInstallments} paid
        &nbsp;·&nbsp; ${fmtMoney(inst!.remainingCents)} remaining of ${fmtMoney(inst!.planTotalCents)} total
      </div>
    </div>
    `
    : "";

  // ── Amount label ──
  const amountLabel = isInstallment
    ? `Installment ${inst!.number}/${inst!.totalInstallments}`
    : "Total";

  // ── Sessions section (hidden for digital/recorded enrollments) ──
  const sessionsHtml = args.isDigital
    ? ""
    : args.sessions.length > 0
      ? `
        <hr style="border:none;border-top:1px solid rgba(0,0,0,0.08);margin:16px 0"/>
        <h3 style="margin:0 0 8px;color:${brand.text};font-size:14px">Scheduled sessions</h3>
        <table style="width:100%;border:1px solid rgba(0,0,0,0.06);border-radius:14px;overflow:hidden;border-collapse:separate;border-spacing:0">
          ${rows}
        </table>
      `
      : `
        <hr style="border:none;border-top:1px solid rgba(0,0,0,0.08);margin:16px 0"/>
        <h3 style="margin:0 0 8px;color:${brand.text};font-size:14px">Scheduled sessions</h3>
        <table style="width:100%;border:1px solid rgba(0,0,0,0.06);border-radius:14px;overflow:hidden;border-collapse:separate;border-spacing:0">
          <tr><td style="padding:12px;color:${brand.muted}">No sessions scheduled yet.</td></tr>
        </table>
      `;

  return `
  <div style="background:${brand.bg};padding:24px 0">
    <div style="max-width:640px;margin:0 auto;background:#fff;border-radius:18px;box-shadow:0 10px 30px rgba(0,0,0,0.08);overflow:hidden;border:1px solid rgba(0,0,0,0.06)">
      <div style="padding:20px 22px 10px;display:flex;justify-content:space-between;align-items:center">
        <img
          src="https://masteringkriah.com/logo.png"
          alt="Logo"
          style="height:44px;display:block"
        />
        <div style="font-size:12px;color:${brand.muted};font-weight:700">Invoice #${args.invoiceNumber}</div>
      </div>

      <div style="padding:0 22px 22px">
        <div style="margin:10px 0">${statusPill}</div>

        <h2 style="margin:8px 0 8px;font-size:18px;color:${brand.text}">${args.programLabel}</h2>

        <p style="margin:0 0 10px;color:${brand.text};font-size:13px;line-height:1.55">${greeting}</p>
        <p style="margin:0 0 14px;color:${brand.text};font-size:13px;line-height:1.55">${headline}</p>

        <div style="background:rgba(0,0,0,0.03);border:1px solid rgba(0,0,0,0.06);border-radius:14px;padding:12px;margin:12px 0">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <div style="font-size:12px;color:${brand.muted};font-weight:700">${amountLabel}</div>
            <div style="font-size:18px;color:${brand.text};font-weight:800">${money}</div>
          </div>
          <div style="margin-top:4px;font-size:12px;color:${brand.muted}">
            For: <strong style="color:${brand.text}">${args.studentName}</strong>
          </div>${args.notes ? `
          <div style="margin-top:6px;font-size:12px;color:${brand.muted};line-height:1.4;border-top:1px solid rgba(0,0,0,0.06);padding-top:6px">
            ${args.notes}
          </div>` : ""}
        </div>

        ${installmentSummaryHtml}
        ${sessionsHtml}

        <p style="margin:14px 0 0;font-size:11px;color:${brand.muted}">
          The invoice PDF is attached for your records.
        </p>
      </div>
    </div>
  </div>
  `;
}
