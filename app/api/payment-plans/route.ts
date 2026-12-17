// app/api/payment-plans/route.ts
import { NextResponse } from "next/server";
export const runtime = "nodejs";
import { db } from "@/db";
import {
  paymentPlans,
  installments,
  type ProgramType,
  type PaymentMethod,
  type InstallmentStatus,
} from "@/db/schema";
import { eq, desc } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

const allowedStatuses: InstallmentStatus[] = ["PENDING", "SENT", "PAID", "OVERDUE"];
const allowedPaymentMethods: PaymentMethod[] = ["CASH", "CHECK", "ZELLE", "CREDIT_CARD", "OTHER"];

/**
 * GET /api/payment-plans?studentId=123
 * Returns the most recent payment plan (with installments) for a student.
 */
export async function GET(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const { searchParams } = new URL(req.url);
    const studentId = Number(searchParams.get("studentId"));

    if (!studentId || Number.isNaN(studentId)) {
      return NextResponse.json({ ok: false, error: "Missing or invalid studentId" }, { status: 400 });
    }

    const [plan] = await db
      .select()
      .from(paymentPlans)
      .where(eq(paymentPlans.studentId, studentId))
      .orderBy(desc(paymentPlans.createdAt))
      .limit(1);

    if (!plan) {
      return NextResponse.json({ ok: true, plan: null });
    }

    const planInstallments = await db
      .select()
      .from(installments)
      .where(eq(installments.paymentPlanId, plan.id))
      .orderBy(installments.installmentNumber);

    return NextResponse.json({
      ok: true,
      plan: {
        ...plan,
        installments: planInstallments,
      },
    });
  } catch (err: any) {
    console.error("GET /api/payment-plans error", err);
    return NextResponse.json({ ok: false, error: err?.message || "Failed to load payment plans" }, { status: 500 });
  }
}

/**
 * POST /api/payment-plans
 * Creates a new payment plan with installments.
 */
export async function POST(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const body = await req.json();

    const {
      studentId,
      enrollmentId = null,
      programType,
      totalAmountCents,
      numberOfInstallments,
      startDate,
      endDate,
      notes,
      recipientEmail,
      installments: installmentRows,
    } = body ?? {};

    // ── Validation ──
    if (typeof studentId !== "number" || Number.isNaN(studentId)) {
      return NextResponse.json({ ok: false, error: "Invalid or missing studentId" }, { status: 400 });
    }
    if (!programType) {
      return NextResponse.json({ ok: false, error: "Missing programType" }, { status: 400 });
    }
    if (typeof totalAmountCents !== "number" || totalAmountCents <= 0) {
      return NextResponse.json({ ok: false, error: "Invalid totalAmountCents" }, { status: 400 });
    }
    if (typeof numberOfInstallments !== "number" || numberOfInstallments < 1) {
      return NextResponse.json({ ok: false, error: "Invalid numberOfInstallments" }, { status: 400 });
    }
    if (!startDate || !endDate) {
      return NextResponse.json({ ok: false, error: "Missing startDate or endDate" }, { status: 400 });
    }
    if (!Array.isArray(installmentRows) || installmentRows.length === 0) {
      return NextResponse.json({ ok: false, error: "Missing installments array" }, { status: 400 });
    }

    // ── Create the plan ──
    const [plan] = await db
      .insert(paymentPlans)
      .values({
        studentId,
        enrollmentId: enrollmentId ?? null,
        programType: programType as ProgramType,
        totalAmountCents,
        numberOfInstallments,
        startDate,
        endDate,
        notes: notes ?? null,
        recipientEmail: recipientEmail ?? null,
      })
      .returning();

    // ── Create installments ──
    const createdInstallments = await db
      .insert(installments)
      .values(
        installmentRows.map((inst: any) => ({
          paymentPlanId: plan.id,
          installmentNumber: inst.installmentNumber,
          amountCents: inst.amountCents,
          dueDate: inst.dueDate,
          status: (allowedStatuses.includes(inst.status) ? inst.status : "PENDING") as InstallmentStatus,
          isPaid: inst.isPaid ?? false,
          paymentMethod:
            inst.paymentMethod && allowedPaymentMethods.includes(inst.paymentMethod)
              ? (inst.paymentMethod as PaymentMethod)
              : null,
          paidAt: inst.isPaid ? new Date() : null,
          notes: inst.notes ?? null,
        })),
      )
      .returning();

    return NextResponse.json({
      ok: true,
      planId: plan.id,
      plan,
      installments: createdInstallments,
    });
  } catch (err: any) {
    console.error("POST /api/payment-plans error", err);
    return NextResponse.json({ ok: false, error: err?.message || "Failed to create payment plan" }, { status: 500 });
  }
}
