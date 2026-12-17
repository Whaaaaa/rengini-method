// app/api/payment-plans/[planId]/installments/[installmentId]/send/route.ts
import { NextResponse } from "next/server";
export const runtime = "nodejs";
import { db } from "@/db";
import {
  paymentPlans,
  installments,
  enrollments,
  students,
  parents,
  studentParents,
  appointments,
} from "@/db/schema";
import { eq, and, asc, desc } from "drizzle-orm";

import { sendInvoiceEmail } from "@/lib/email/sendInvoiceEmail";
import { renderInvoiceEmailHtml } from "@/lib/email/renderInvoiceEmail";
import { renderInvoicePdfBuffer } from "@/lib/invoices/renderInvoicePdf";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function programLabel(pt: string): string {
  if (pt === "FULL") return "Full Program";
  if (pt === "LETTERS") return "Just Letters";
  return "Code Method";
}

/**
 * POST /api/payment-plans/[planId]/installments/[installmentId]/send
 *
 * Sends an invoice email for a single installment with plan summary context
 * and the student's scheduled sessions.
 * Body: { recipientEmail: string }
 */
export async function POST(req: Request, props: any) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const params = await props.params;
    const planId = Number(params.planId);
    const installmentId = Number(params.installmentId);

    if (!planId || Number.isNaN(planId)) {
      return NextResponse.json({ ok: false, error: "Invalid planId" }, { status: 400 });
    }
    if (!installmentId || Number.isNaN(installmentId)) {
      return NextResponse.json({ ok: false, error: "Invalid installmentId" }, { status: 400 });
    }

    const body = await req.json();
    const { recipientEmail } = body ?? {};

    if (!recipientEmail || typeof recipientEmail !== "string") {
      return NextResponse.json({ ok: false, error: "Missing recipientEmail" }, { status: 400 });
    }

    // ── Load plan ──
    const [plan] = await db
      .select()
      .from(paymentPlans)
      .where(eq(paymentPlans.id, planId))
      .limit(1);

    if (!plan) {
      return NextResponse.json({ ok: false, error: "Payment plan not found" }, { status: 404 });
    }

    // ── Load the specific installment ──
    const [installment] = await db
      .select()
      .from(installments)
      .where(eq(installments.id, installmentId))
      .limit(1);

    if (!installment || installment.paymentPlanId !== planId) {
      return NextResponse.json({ ok: false, error: "Installment not found" }, { status: 404 });
    }

    // ── Load ALL installments for plan summary ──
    const allInstallments = await db
      .select()
      .from(installments)
      .where(eq(installments.paymentPlanId, planId))
      .orderBy(installments.installmentNumber);

    const paidInstallments = allInstallments.filter((i) => i.isPaid);
    const paidCents = paidInstallments.reduce((sum, i) => sum + i.amountCents, 0);
    const remainingCents = plan.totalAmountCents - paidCents;

    // ── Load student + parent ──
    const [stu] = await db
      .select()
      .from(students)
      .where(eq(students.id, plan.studentId))
      .limit(1);

    const [sp] = await db
      .select({ parentId: studentParents.parentId })
      .from(studentParents)
      .where(eq(studentParents.studentId, plan.studentId))
      .limit(1);

    const [par] = sp?.parentId
      ? await db.select().from(parents).where(eq(parents.id, sp.parentId)).limit(1)
      : [null];

    const timeZone = par?.timeZone ?? "America/Los_Angeles";
    const to = recipientEmail.trim();
    const studentName = stu?.fullName ?? "Student";
    const label = programLabel(plan.programType);

    // Determine if this is a digital/recorded enrollment
    const enrollmentRow = plan.enrollmentId
      ? await db.query.enrollments.findFirst({ where: (t, { eq }) => eq(t.id, plan.enrollmentId!) })
      : await db
          .select({ isDigital: enrollments.isDigital })
          .from(enrollments)
          .where(eq(enrollments.studentId, plan.studentId))
          .orderBy(desc(enrollments.createdAt))
          .limit(1)
          .then((rows) => rows[0] ?? null);
    const isDigital = enrollmentRow?.isDigital ?? false;

    // ── Load scheduled sessions (appointments) ──
    const appts = await db
      .select()
      .from(appointments)
      .where(
        and(
          eq(appointments.studentId, plan.studentId),
          eq(appointments.status, "confirmed"),
        ),
      )
      .orderBy(asc(appointments.startsAt));

    const fmtDateISO = (d: Date) =>
      new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(d);

    const fmtTime = (d: Date) =>
      new Intl.DateTimeFormat("en-US", {
        timeZone,
        hour: "numeric",
        minute: "2-digit",
      }).format(d);

    const sessions = appts.map((a, idx) => {
      const n = a.sessionNumber ?? idx + 1;
      const start = new Date(a.startsAt);
      const end = new Date(a.endsAt);
      return {
        label: `Session ${n}`,
        dateISO: fmtDateISO(start),
        startTime: fmtTime(start),
        endTime: fmtTime(end),
        timezone: timeZone,
      };
    });

    // ── Shared installment context ──
    const installmentContext = {
      number: installment.installmentNumber,
      totalInstallments: plan.numberOfInstallments,
      dueDate: installment.dueDate as string,
      planTotalCents: plan.totalAmountCents,
      paidInstallments: paidInstallments.length,
      paidCents,
      remainingCents,
    };

    // ── Build email HTML ──
    const html = renderInvoiceEmailHtml({
      parentName: par?.fullName ?? undefined,
      studentName,
      invoiceNumber: installment.id,
      isPaid: installment.isPaid,
      amountCents: installment.amountCents,
      programLabel: label,
      notes: installment.notes ?? plan.notes ?? null,
      sessions,
      installment: installmentContext,
      isDigital,
    });

    // ── Build PDF ──
    const pdfBuffer = await renderInvoicePdfBuffer({
      invoiceId: installment.id,
      studentName,
      programType: label,
      amountCents: installment.amountCents,
      createdAt: installment.createdAt ?? new Date(),
      notes: installment.notes ?? null,
      isPaid: installment.isPaid,
      installment: installmentContext,
    });

    // ── Email subject + text ──
    const subject = installment.isPaid
      ? `Payment received — Installment ${installment.installmentNumber}/${plan.numberOfInstallments}`
      : `Payment due — Installment ${installment.installmentNumber}/${plan.numberOfInstallments} (${currency.format(installment.amountCents / 100)})`;

    const text = installment.isPaid
      ? `Payment received for installment ${installment.installmentNumber} of ${plan.numberOfInstallments}. Thank you!`
      : `Installment ${installment.installmentNumber} of ${plan.numberOfInstallments} is due on ${installment.dueDate}. Amount: ${currency.format(installment.amountCents / 100)}. Plan total: ${currency.format(plan.totalAmountCents / 100)}, remaining: ${currency.format(remainingCents / 100)}.`;

    await sendInvoiceEmail({
      to,
      subject,
      html,
      text,
      pdfBuffer,
      filename: `Installment-${installment.installmentNumber}-of-${plan.numberOfInstallments}.pdf`,
    });

    // ── Mark installment as sent ──
    const [updated] = await db
      .update(installments)
      .set({
        status: installment.isPaid ? installment.status : "SENT",
        invoiceSentAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(installments.id, installmentId))
      .returning();

    return NextResponse.json({ ok: true, installment: updated });
  } catch (err: any) {
    console.error("POST /api/payment-plans/[planId]/installments/[installmentId]/send error", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to send installment invoice" },
      { status: 500 },
    );
  }
}
