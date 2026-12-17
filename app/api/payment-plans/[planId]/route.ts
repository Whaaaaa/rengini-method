// app/api/payment-plans/[planId]/route.ts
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
import { eq } from "drizzle-orm";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

const allowedStatuses: InstallmentStatus[] = ["PENDING", "SENT", "PAID", "OVERDUE"];
const allowedPaymentMethods: PaymentMethod[] = ["CASH", "CHECK", "ZELLE", "CREDIT_CARD", "OTHER"];

/**
 * PUT /api/payment-plans/[planId]
 * Updates an existing payment plan and upserts its installments.
 */
export async function PUT(req: Request, props: any) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  try {
    const params = await props.params;
    const planId = Number(params.planId);

    if (!planId || Number.isNaN(planId)) {
      return NextResponse.json({ ok: false, error: "Invalid planId" }, { status: 400 });
    }

    const body = await req.json();
    const {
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

    // ── Verify plan exists ──
    const [existing] = await db
      .select()
      .from(paymentPlans)
      .where(eq(paymentPlans.id, planId))
      .limit(1);

    if (!existing) {
      return NextResponse.json({ ok: false, error: "Payment plan not found" }, { status: 404 });
    }

    // ── Update the plan ──
    const [updatedPlan] = await db
      .update(paymentPlans)
      .set({
        programType: programType as ProgramType,
        totalAmountCents,
        numberOfInstallments,
        startDate,
        endDate,
        notes: notes ?? null,
        recipientEmail: recipientEmail ?? null,
        updatedAt: new Date(),
      })
      .where(eq(paymentPlans.id, planId))
      .returning();

    // ── Delete old installments and re-insert ──
    // (simpler than diffing; preserves isPaid state via the incoming rows)
    await db.delete(installments).where(eq(installments.paymentPlanId, planId));

    const createdInstallments = await db
      .insert(installments)
      .values(
        installmentRows.map((inst: any) => ({
          paymentPlanId: planId,
          installmentNumber: inst.installmentNumber,
          amountCents: inst.amountCents,
          dueDate: inst.dueDate,
          status: (allowedStatuses.includes(inst.status) ? inst.status : "PENDING") as InstallmentStatus,
          isPaid: inst.isPaid ?? false,
          paymentMethod:
            inst.paymentMethod && allowedPaymentMethods.includes(inst.paymentMethod)
              ? (inst.paymentMethod as PaymentMethod)
              : null,
          paidAt: inst.isPaid && inst.paidAt ? new Date(inst.paidAt) : inst.isPaid ? new Date() : null,
          invoiceSentAt: inst.invoiceSentAt ? new Date(inst.invoiceSentAt) : null,
          notes: inst.notes ?? null,
        })),
      )
      .returning();

    return NextResponse.json({
      ok: true,
      planId: updatedPlan.id,
      plan: updatedPlan,
      installments: createdInstallments,
    });
  } catch (err: any) {
    console.error("PUT /api/payment-plans/[planId] error", err);
    return NextResponse.json(
      { ok: false, error: err?.message || "Failed to update payment plan" },
      { status: 500 },
    );
  }
}