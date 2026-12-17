// app/api/invoices/route.ts
import { NextResponse } from "next/server";
export const runtime = "nodejs";
import { db } from "@/db";
import {
  appointments,
  enrollments,
  invoices,
  parents,
  pricingSettings,
  studentParents,
  students,
  type PaymentMethod,
  type ProgramType,
} from "@/db/schema";
import { and, asc, desc, eq } from "drizzle-orm";

import { sendInvoiceEmail } from "@/lib/email/sendInvoiceEmail";
import { renderInvoiceEmailHtml } from "@/lib/email/renderInvoiceEmail";
import { renderInvoicePdfBuffer } from "@/lib/invoices/renderInvoicePdf";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchParams } = new URL(req.url);
    const studentIdParam = searchParams.get("studentId");
    const studentId = studentIdParam ? parseInt(studentIdParam, 10) : NaN;

    if (Number.isNaN(studentId)) {
      return NextResponse.json({ ok: false, error: "Invalid or missing studentId" }, { status: 400 });
    }

    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.studentId, studentId))
      .orderBy(desc(invoices.createdAt))
      .limit(1);

    if (!invoice) {
      return NextResponse.json({ ok: true, invoice: null });
    }

    return NextResponse.json({ ok: true, invoice });
  } catch (err: any) {
    console.error("GET /api/invoices error", err);
    return NextResponse.json({ ok: false, error: err?.message || "Failed to fetch invoice" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json();

    const {
      studentId,
      enrollmentId = null,
      amountCents,
      programType,
      isPaid = false,
      paymentMethod = null,
      notes,
      recipientEmail,
      sendEmail = false,
      paymentPlanId = null, // NEW: optional link to a payment plan
    } = body ?? {};

    if (typeof studentId !== "number" || Number.isNaN(studentId)) {
      return NextResponse.json({ ok: false, error: "Invalid or missing studentId" }, { status: 400 });
    }

    if (typeof amountCents !== "number" || amountCents <= 0) {
      return NextResponse.json({ ok: false, error: "Invalid amountCents" }, { status: 400 });
    }

    if (!programType) {
      return NextResponse.json({ ok: false, error: "Missing programType" }, { status: 400 });
    }

    const allowedPaymentMethods: PaymentMethod[] = ["CASH", "CHECK", "ZELLE", "CREDIT_CARD", "OTHER"];

    const pm: PaymentMethod | null =
      paymentMethod && allowedPaymentMethods.includes(paymentMethod) ? (paymentMethod as PaymentMethod) : null;

    if (isPaid && !pm) {
      return NextResponse.json(
        { ok: false, error: "Payment method required when invoice is marked paid." },
        { status: 400 },
      );
    }

    const [created] = await db
      .insert(invoices)
      .values({
        studentId,
        enrollmentId,
        amountCents,
        programType: programType as ProgramType,
        isPaid,
        paymentMethod: pm,
        notes: notes ?? null,
        recipientEmail: recipientEmail ?? null,
        paymentPlanId: paymentPlanId ?? null, // NEW
        paidAt: isPaid ? new Date() : null,
      })
      .returning();

    if (sendEmail) {
      // Load student + (primary) parent for timezone + greeting
      const [stu] = await db.select().from(students).where(eq(students.id, studentId)).limit(1);

      const [sp] = await db
        .select({ parentId: studentParents.parentId })
        .from(studentParents)
        .where(eq(studentParents.studentId, studentId))
        .limit(1);

      const [par] = sp?.parentId
        ? await db.select().from(parents).where(eq(parents.id, sp.parentId)).limit(1)
        : [null];

      const timeZone = par?.timeZone ?? "America/Los_Angeles";
      const to = (recipientEmail ?? created.recipientEmail ?? par?.email ?? "").trim();

      // Determine if this is a digital/recorded enrollment
      const enrollmentRow = enrollmentId
        ? await db.query.enrollments.findFirst({ where: (t, { eq }) => eq(t.id, enrollmentId) })
        : await db
            .select({ isDigital: enrollments.isDigital })
            .from(enrollments)
            .where(eq(enrollments.studentId, studentId))
            .orderBy(desc(enrollments.createdAt))
            .limit(1)
            .then((rows) => rows[0] ?? null);
      const isDigital = enrollmentRow?.isDigital ?? false;

      if (!to) {
        return NextResponse.json({ ok: false, error: "Missing recipient email" }, { status: 400 });
      }

      const appts = await db
        .select()
        .from(appointments)
        .where(and(eq(appointments.studentId, studentId), eq(appointments.status, "confirmed")))
        .orderBy(asc(appointments.startsAt));

      const fmtDateISO = (d: Date) =>
        new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

      const fmtTime = (d: Date) =>
        new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", minute: "2-digit" }).format(d);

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

      const programLabel =
        created.programType === "FULL"
          ? "Full Program"
          : created.programType === "LETTERS"
            ? "Just Letters"
            : "Code Method";

      // Fetch extended appointments and pricing for receipt breakdown
      const extAppts = await db
        .select({
          startsAt: appointments.startsAt,
          extendedIsFree: appointments.extendedIsFree,
        })
        .from(appointments)
        .where(
          and(
            eq(appointments.studentId, studentId),
            eq(appointments.isExtended, true),
          ),
        )
        .orderBy(asc(appointments.startsAt));

      const pricingRow = extAppts.length > 0
        ? await db.query.pricingSettings.findFirst()
        : null;

      const extWeekRate = pricingRow?.extendedWeekPriceCents ?? 24000;

      const extWeeksNote =
        extAppts.length > 0
          ? "\n\nExtended weeks:\n" +
            extAppts
              .map((a) => {
                const d = new Intl.DateTimeFormat("en-US", {
                  dateStyle: "medium",
                  timeZone: "America/Los_Angeles",
                }).format(new Date(a.startsAt));
                return a.extendedIsFree
                  ? `  • ${d} (free)`
                  : `  • ${d} (+$${(extWeekRate / 100).toFixed(2)})`;
              })
              .join("\n")
          : "";

      // Build HTML email
      const html = renderInvoiceEmailHtml({
        parentName: par?.fullName ?? undefined,
        studentName: stu?.fullName ?? "Student",
        invoiceNumber: created.id,
        isPaid: created.isPaid,
        amountCents: created.amountCents,
        programLabel,
        notes: created.notes ?? null,
        sessions,
        isDigital,
      });

      // Build PDF buffer
      const combinedNotes = [created.notes, extWeeksNote].filter(Boolean).join("") || null;

      const pdfBuffer = await renderInvoicePdfBuffer({
        invoiceId: created.id,
        studentName: stu?.fullName ?? "Student",
        programType: programLabel,
        amountCents: created.amountCents,
        createdAt: created.createdAt ?? new Date(),
        notes: combinedNotes,
        isPaid: created.isPaid,
      });

      const subject = created.isPaid
        ? `Payment received — Invoice #${created.id}`
        : `Invoice #${created.id} — Payment requested`;

      const text = created.isPaid
        ? `Your payment went through successfully. Welcome to the journey towards success B"H!`
        : `Attached is your invoice PDF. Please submit payment at your earliest convenience.`;

      await sendInvoiceEmail({
        to,
        subject,
        html,
        text,
        pdfBuffer,
        filename: `Invoice-${created.id}.pdf`,
      });
    }

    return NextResponse.json({ ok: true, invoice: created, invoiceId: created.id });
  } catch (err: any) {
    console.error("POST /api/invoices error", err);
    return NextResponse.json({ ok: false, error: err?.message || "Failed to create invoice" }, { status: 500 });
  }
}
