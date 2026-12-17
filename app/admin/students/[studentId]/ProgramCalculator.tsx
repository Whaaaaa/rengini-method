"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import type { ProgramType as DbProgramType } from "@/db/schema";
import { useRouter } from "next/navigation";

type ProgramType = DbProgramType;
type PaymentMethod = "CASH" | "CHECK" | "ZELLE" | "CREDIT_CARD" | "OTHER";
type InstallmentStatus = "PENDING" | "SENT" | "PAID" | "OVERDUE";

type ParentContact = {
  id: number | null;
  fullName: string | null;
  email: string | null;
};

type PricingSettings = {
  fullPriceCents: number;
  lettersPriceCents: number;
  extendedWeekPriceCents: number;
  inSchoolFeeCents: number;
  additionalMonthCents: number;
  codeMethodPriceCents: number;
};

type Installment = {
  id?: number;
  installmentNumber: number;
  amountCents: number;
  dueDate: string;
  status: InstallmentStatus;
  isPaid: boolean;
  paymentMethod: PaymentMethod | null;
  paidAt: string | null;
  invoiceSentAt: string | null;
  notes: string | null;
};

type SavedPlan = {
  id: number;
  programType: ProgramType;
  totalAmountCents: number;
  numberOfInstallments: number;
  startDate: string;
  endDate: string;
  notes: string | null;
  recipientEmail: string | null;
  createdAt: string | null;
  installments: Installment[];
};

type ExtendedAppt = {
  id: number;
  startsAt: string;
  isFree: boolean;
};

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00.000Z");
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(d);
}

function formatDateTimeLA(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Los_Angeles",
  }).format(new Date(iso));
}

function generateInstallmentSchedule(
  totalCents: number,
  count: number,
  startDate: string,
  endDate: string,
): Installment[] {
  if (count <= 0 || !startDate || !endDate) return [];

  const perInstallment = Math.floor(totalCents / count);
  const remainder = totalCents - perInstallment * count;

  const start = new Date(startDate + "T00:00:00.000Z");
  const end = new Date(endDate + "T00:00:00.000Z");

  const installments: Installment[] = [];

  for (let i = 0; i < count; i++) {
    let dueDate: Date;
    if (count === 1) {
      dueDate = start;
    } else {
      const totalMs = end.getTime() - start.getTime();
      const stepMs = totalMs / (count - 1);
      dueDate = new Date(start.getTime() + stepMs * i);
    }

    const amount = i === count - 1 ? perInstallment + remainder : perInstallment;

    installments.push({
      installmentNumber: i + 1,
      amountCents: amount,
      dueDate: dueDate.toISOString().slice(0, 10),
      status: "PENDING",
      isPaid: false,
      paymentMethod: null,
      paidAt: null,
      invoiceSentAt: null,
      notes: null,
    });
  }

  return installments;
}

function statusBadge(status: InstallmentStatus, isPaid: boolean) {
  if (isPaid) return "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100";
  switch (status) {
    case "SENT": return "bg-blue-50 text-blue-700 ring-1 ring-blue-100";
    case "OVERDUE": return "bg-red-50 text-red-700 ring-1 ring-red-100";
    default: return "bg-neutral-100 text-neutral-600 ring-1 ring-neutral-200";
  }
}

function statusLabel(status: InstallmentStatus, isPaid: boolean) {
  if (isPaid) return "Paid";
  switch (status) {
    case "SENT": return "Sent";
    case "OVERDUE": return "Overdue";
    default: return "Pending";
  }
}

export default function ProgramCalculator({
  defaultProgramType,
  studentId,
  parents,
  savedPlans = [],
  extendedAppointments = [],
}: {
  defaultProgramType: ProgramType;
  studentId: number;
  parents: ParentContact[];
  savedPlans?: SavedPlan[];
  extendedAppointments?: ExtendedAppt[];
}) {
  const [programType, setProgramType] = useState<ProgramType>(defaultProgramType);
  const [inSchool, setInSchool] = useState<boolean>(false);
  const [additionalMonths, setAdditionalMonths] = useState<number>(0);

  // ─── Extended appointments ───
  const [extendedAppts, setExtendedAppts] = useState<ExtendedAppt[]>(extendedAppointments);
  const [showAddExt, setShowAddExt] = useState(false);
  const [newExtDate, setNewExtDate] = useState("");
  const [newExtTime, setNewExtTime] = useState("10:00");
  const [newExtFree, setNewExtFree] = useState(false);
  const [addingExt, setAddingExt] = useState(false);

  // ─── Payment mode toggle ───
  const [paymentMode, setPaymentMode] = useState<"full" | "plan">(
    savedPlans.length > 0 ? "plan" : "full",
  );

  // ─── Pay-in-full state ───
  const [isPaid, setIsPaid] = useState<boolean>(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [invoiceNotes, setInvoiceNotes] = useState<string>("");
  const [invoiceId, setInvoiceId] = useState<number | null>(null);

  // ─── Payment plan state ───
  const latestPlan = savedPlans[0] ?? null;

  const [planStartDate, setPlanStartDate] = useState<string>(latestPlan?.startDate ?? "");
  const [planEndDate, setPlanEndDate] = useState<string>(latestPlan?.endDate ?? "");
  const [numberOfInstallments, setNumberOfInstallments] = useState<number>(
    latestPlan?.numberOfInstallments ?? 2,
  );
  const [installments, setInstallments] = useState<Installment[]>(
    latestPlan?.installments ?? [],
  );
  const [planId, setPlanId] = useState<number | null>(latestPlan?.id ?? null);
  const [planNotes, setPlanNotes] = useState<string>(latestPlan?.notes ?? "");

  // ─── Email / PDF sending ───
  const firstParentWithEmail = parents.find((p) => p.email);
  const [recipientChoice, setRecipientChoice] = useState<string>(
    latestPlan?.recipientEmail ?? firstParentWithEmail?.email ?? "",
  );
  const [customEmail, setCustomEmail] = useState<string>("");

  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [showSumMismatchModal, setShowSumMismatchModal] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // ─── Pricing from DB ───
  const [pricing, setPricing] = useState<PricingSettings | null>(null);
  const [pricingLoading, setPricingLoading] = useState<boolean>(true);

  const isCodeMethod = programType === "CODE_METHOD";
  const showExtendedAndAddOns = !isCodeMethod;

  const paymentMethodLabel = (pm: PaymentMethod) => {
    switch (pm) {
      case "CASH": return "Cash";
      case "CHECK": return "Check";
      case "ZELLE": return "Zelle / bank transfer";
      case "CREDIT_CARD": return "Credit card";
      case "OTHER": return "Other";
      default: return pm;
    }
  };

  const effectiveRecipientEmail =
    recipientChoice === "__custom" ? customEmail.trim() : recipientChoice;

  useEffect(() => {
    if (latestPlan?.recipientEmail) {
      const parentMatch = parents.find((p) => p.email === latestPlan.recipientEmail);
      if (parentMatch?.email) {
        setRecipientChoice(parentMatch.email);
      } else {
        setRecipientChoice("__custom");
        setCustomEmail(latestPlan.recipientEmail);
      }
    }
  }, [latestPlan?.recipientEmail, parents]);

  // ─── Load pricing ───
  useEffect(() => {
    let cancelled = false;
    async function loadPricing() {
      try {
        setPricingLoading(true);
        const res = await fetch("/api/pricing");
        const j = await res.json();
        if (!res.ok || !j.ok || !j.pricing) return;
        if (cancelled) return;
        setPricing(j.pricing as PricingSettings);
      } catch (e) {
        console.error("Failed to load pricing", e);
      } finally {
        if (!cancelled) setPricingLoading(false);
      }
    }
    loadPricing();
    return () => { cancelled = true; };
  }, []);

  // ─── Load latest invoice ───
  useEffect(() => {
    let cancelled = false;
    async function loadInvoice() {
      try {
        const res = await fetch(`/api/invoices?studentId=${studentId}`);
        const j = await res.json();
        if (!res.ok || !j.ok || !j.invoice) return;
        if (cancelled) return;

        const inv = j.invoice as {
          id: number;
          programType: ProgramType;
          isPaid: boolean;
          paymentMethod: PaymentMethod | null;
          notes: string | null;
          recipientEmail: string | null;
          paymentPlanId: number | null;
        };

        setInvoiceId(inv.id);
        if (!latestPlan) setProgramType(inv.programType);
        setIsPaid(inv.isPaid);
        if (inv.paymentMethod) setPaymentMethod(inv.paymentMethod);
        setInvoiceNotes(inv.notes ?? "");

        if (inv.recipientEmail && !latestPlan) {
          const parentMatch = parents.find((p) => p.email === inv.recipientEmail);
          if (parentMatch?.email) {
            setRecipientChoice(parentMatch.email);
            setCustomEmail("");
          } else {
            setRecipientChoice("__custom");
            setCustomEmail(inv.recipientEmail);
          }
        }
      } catch (e) {
        console.error("Failed to load invoice", e);
      }
    }
    loadInvoice();
    return () => { cancelled = true; };
  }, [studentId, parents, latestPlan]);

  // ─── Total computed from pricing ───
  const totalCents = useMemo(() => {
    if (!pricing) return 0;

    if (programType === "CODE_METHOD") {
      return pricing.codeMethodPriceCents ?? 58000;
    }

    const base =
      programType === "FULL" ? pricing.fullPriceCents : pricing.lettersPriceCents;
    const paidExtCount = extendedAppts.filter((a) => !a.isFree).length;
    const extraWeeks = paidExtCount * pricing.extendedWeekPriceCents;
    const inSchoolFee = inSchool ? pricing.inSchoolFeeCents : 0;
    const extraMonths = Math.max(0, additionalMonths) * (pricing.additionalMonthCents ?? 0);
    return base + extraWeeks + inSchoolFee + extraMonths;
  }, [pricing, programType, extendedAppts, inSchool, additionalMonths]);

  const total = totalCents / 100;
  const router = useRouter();

  // ─── Generate schedule ───
  const handleGenerateSchedule = useCallback(() => {
    if (!planStartDate || !planEndDate || numberOfInstallments < 1) return;
    const schedule = generateInstallmentSchedule(
      totalCents, numberOfInstallments, planStartDate, planEndDate,
    );
    setInstallments(schedule);
  }, [totalCents, numberOfInstallments, planStartDate, planEndDate]);

  useEffect(() => {
    if (paymentMode !== "plan" || planId) return;
    if (planStartDate && planEndDate && numberOfInstallments >= 1) {
      handleGenerateSchedule();
    }
  }, [paymentMode, planId, totalCents, numberOfInstallments, planStartDate, planEndDate, handleGenerateSchedule]);

  // ─── Installment actions ───
  function updateInstallment(index: number, updates: Partial<Installment>) {
    setInstallments((prev) =>
      prev.map((inst, i) => (i === index ? { ...inst, ...updates } : inst)),
    );
  }

  function toggleInstallmentPaid(index: number) {
    setInstallments((prev) =>
      prev.map((inst, i) => {
        if (i !== index) return inst;
        const nowPaid = !inst.isPaid;
        return {
          ...inst,
          isPaid: nowPaid,
          status: nowPaid ? ("PAID" as InstallmentStatus) : ("PENDING" as InstallmentStatus),
          paidAt: nowPaid ? new Date().toISOString() : null,
        };
      }),
    );
  }

  // ─── Extended week actions ───
  async function addExtendedWeek() {
    if (!newExtDate || !newExtTime) return;
    setAddingExt(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/appointments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          studentId,
          date: newExtDate,
          time: newExtTime,
          durationMins: 15,
          isExtended: true,
          extendedIsFree: newExtFree,
        }),
      });
      const j = await res.json();
      if (!j.ok) throw new Error(j.error || "Failed to add extended week");
      setExtendedAppts((prev) => [
        ...prev,
        { id: j.appointment.id, startsAt: j.appointment.startsAt, isFree: newExtFree },
      ]);
      setShowAddExt(false);
      setNewExtDate("");
      setNewExtTime("10:00");
      setNewExtFree(false);
      router.refresh();
    } catch (e: any) {
      setErrorMessage(e.message);
    } finally {
      setAddingExt(false);
    }
  }

  async function removeExtendedWeek(id: number) {
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/appointments?id=${id}`, { method: "DELETE" });
      const j = await res.json();
      if (!j.ok) throw new Error(j.error || "Failed to remove extended week");
      setExtendedAppts((prev) => prev.filter((a) => a.id !== id));
      router.refresh();
    } catch (e: any) {
      setErrorMessage(e.message);
    }
  }

  // ─── Save pay-in-full invoice ───
  async function saveInvoice(options?: { sendEmail?: boolean }) {
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const body = {
        studentId,
        enrollmentId: null as number | null,
        programType,
        amountCents: totalCents,
        isPaid,
        paymentMethod,
        notes: invoiceNotes || undefined,
        recipientEmail: effectiveRecipientEmail || undefined,
        sendEmail: !!options?.sendEmail && !!effectiveRecipientEmail,
      };

      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });

      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j?.error || "Failed to save invoice");

      if (j.invoiceId) setInvoiceId(j.invoiceId);
      router.refresh();

      setStatusMessage(
        options?.sendEmail
          ? `Invoice saved and email queued to ${effectiveRecipientEmail}.`
          : "Invoice saved.",
      );
    } catch (e: any) {
      setErrorMessage(e?.message || "Failed to save invoice");
    } finally {
      setSaving(false);
      setSending(false);
    }
  }

  // ─── Save payment plan ───
  async function savePaymentPlan() {
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const body = {
        studentId,
        programType,
        totalAmountCents: totalCents,
        numberOfInstallments,
        startDate: planStartDate,
        endDate: planEndDate,
        notes: planNotes || undefined,
        recipientEmail: effectiveRecipientEmail || undefined,
        installments: installments.map((inst) => ({
          id: inst.id ?? undefined,
          installmentNumber: inst.installmentNumber,
          amountCents: inst.amountCents,
          dueDate: inst.dueDate,
          status: inst.status,
          isPaid: inst.isPaid,
          paymentMethod: inst.paymentMethod,
          paidAt: inst.paidAt,
          notes: inst.notes,
        })),
      };

      const method = planId ? "PUT" : "POST";
      const url = planId ? `/api/payment-plans/${planId}` : "/api/payment-plans";

      const res = await fetch(url, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });

      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j?.error || "Failed to save payment plan");

      if (j.planId) setPlanId(j.planId);
      if (j.installments) {
        setInstallments(
          j.installments.map((inst: any) => ({
            id: inst.id,
            installmentNumber: inst.installmentNumber,
            amountCents: inst.amountCents,
            dueDate: inst.dueDate,
            status: inst.status,
            isPaid: inst.isPaid,
            paymentMethod: inst.paymentMethod,
            paidAt: inst.paidAt ? new Date(inst.paidAt).toISOString() : null,
            invoiceSentAt: inst.invoiceSentAt ? new Date(inst.invoiceSentAt).toISOString() : null,
            notes: inst.notes,
          })),
        );
      }

      router.refresh();
      setStatusMessage("Payment plan saved.");
    } catch (e: any) {
      setErrorMessage(e?.message || "Failed to save payment plan");
    } finally {
      setSaving(false);
    }
  }

  // ─── Send installment invoice ───
  async function sendInstallmentInvoice(index: number) {
    const inst = installments[index];
    if (!inst?.id) {
      setErrorMessage("Please save the payment plan first before sending invoices.");
      return;
    }
    if (!effectiveRecipientEmail) {
      setErrorMessage("Please choose or enter an email address first.");
      return;
    }

    setSending(true);
    setStatusMessage(null);
    setErrorMessage(null);

    try {
      const res = await fetch(`/api/payment-plans/${planId}/installments/${inst.id}/send`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ recipientEmail: effectiveRecipientEmail }),
      });

      const j = await res.json();
      if (!res.ok || !j.ok) throw new Error(j?.error || "Failed to send installment invoice");

      updateInstallment(index, {
        status: inst.isPaid ? inst.status : "SENT",
        invoiceSentAt: new Date().toISOString(),
      });

      setStatusMessage(
        `Invoice for installment #${inst.installmentNumber} sent to ${effectiveRecipientEmail}.`,
      );
    } catch (e: any) {
      setErrorMessage(e?.message || "Failed to send installment invoice");
    } finally {
      setSending(false);
    }
  }

  async function handleSendInvoice() {
    if (!effectiveRecipientEmail) {
      setErrorMessage("Please choose or enter an email address first.");
      return;
    }
    setSending(true);
    await saveInvoice({ sendEmail: true });
  }

  const priceLabel = (cents?: number) =>
    cents == null ? "…" : currency.format(cents / 100);

  // ─── Plan summary ───
  const paidInstallments = installments.filter((i) => i.isPaid);
  const paidCents = paidInstallments.reduce((sum, i) => sum + i.amountCents, 0);
  const remainingCents = (planId ? (latestPlan?.totalAmountCents ?? totalCents) : totalCents) - paidCents;

  // ─── Manual override validation ───
  const installmentSum = installments.reduce((sum, i) => sum + i.amountCents, 0);
  const sumMatchesTotal = installmentSum === totalCents;
  const sumDiff = installmentSum - totalCents;

  const inputCls =
    "rounded-md border border-neutral-200 bg-white px-2 py-1 text-xs focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-300";

  return (
    <section className="rounded-2xl border border-emerald-50 bg-white/80 p-4 shadow-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-neutral-900">Payment & Invoice</h2>
        <a href="/admin/settings/pricing" className="text-[11px] font-medium text-emerald-700 hover:underline">
          Edit pricing
        </a>
      </div>

      <p className="mb-4 text-xs text-neutral-500">
        Estimate the total owed, set up a payment plan or pay in full, and send invoices to parents.
      </p>

      {!pricing && !pricingLoading && (
        <div className="mb-3 rounded-lg border border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          Pricing couldn't be loaded. Totals may be inaccurate.
        </div>
      )}

      <div className="space-y-3 text-sm">
        {/* ─── Program type ─── */}
        <div>
          <div className="mb-1 text-xs font-medium text-neutral-700">Program type</div>
          <div className="flex flex-wrap gap-2 rounded-lg bg-neutral-50 p-1">
            {(
              [
                { value: "FULL", label: `Full (${priceLabel(pricing?.fullPriceCents)})` },
                { value: "LETTERS", label: `Letters (${priceLabel(pricing?.lettersPriceCents)})` },
                { value: "CODE_METHOD", label: `Code Method (${priceLabel(pricing?.codeMethodPriceCents ?? 58000)})` },
              ] as { value: ProgramType; label: string }[]
            ).map(({ value, label }) => (
              <button
                key={value}
                type="button"
                onClick={() => setProgramType(value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                  programType === value
                    ? "bg-emerald-500 text-white"
                    : "bg-transparent text-neutral-700 hover:bg-neutral-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>


        {/* ─── Extended weeks + in-school + additional months ─── */}
        {showExtendedAndAddOns && (
          <>
            {/* Extended weeks */}
            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-neutral-700">
                  Extended weeks{" "}
                  <span className="font-normal text-neutral-500">
                    (paid: {priceLabel(pricing?.extendedWeekPriceCents)} each)
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddExt(true)}
                  className="text-[11px] font-medium text-emerald-700 hover:underline"
                >
                  + Add extended week
                </button>
              </div>

              {extendedAppts.length > 0 && (
                <ul className="mb-2 space-y-1">
                  {extendedAppts.map((appt) => (
                    <li
                      key={appt.id}
                      className={`flex items-center justify-between rounded px-2 py-1 text-xs ${
                        appt.isFree
                          ? "bg-purple-50 text-purple-800 ring-1 ring-purple-100"
                          : "bg-orange-50 text-orange-800 ring-1 ring-orange-100"
                      }`}
                    >
                      <span>
                        {formatDateTimeLA(appt.startsAt)}{" "}
                        <span className="font-semibold">
                          {appt.isFree ? "· Free" : `· +${priceLabel(pricing?.extendedWeekPriceCents)}`}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => removeExtendedWeek(appt.id)}
                        className="ml-2 text-neutral-400 hover:text-red-500"
                        title="Remove extended week"
                      >
                        ✕
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {showAddExt && (
                <div className="mt-1 rounded-lg border border-neutral-200 bg-neutral-50 p-3 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-neutral-700">
                        Date (LA)
                      </label>
                      <input
                        type="date"
                        value={newExtDate}
                        onChange={(e) => setNewExtDate(e.target.value)}
                        className={`w-full ${inputCls}`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-neutral-700">
                        Time (LA)
                      </label>
                      <input
                        type="time"
                        value={newExtTime}
                        onChange={(e) => setNewExtTime(e.target.value)}
                        className={`w-full ${inputCls}`}
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      checked={newExtFree}
                      onChange={(e) => setNewExtFree(e.target.checked)}
                      className="h-3 w-3 rounded border-neutral-300 text-purple-600"
                    />
                    <span className="text-neutral-700">Free (no charge to parent)</span>
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={addExtendedWeek}
                      disabled={!newExtDate || addingExt}
                      className="inline-flex items-center rounded-full bg-emerald-600 px-3 py-1 text-[11px] font-medium text-white disabled:opacity-50"
                    >
                      {addingExt ? "Adding…" : "Add week"}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowAddExt(false); setNewExtDate(""); setNewExtTime("10:00"); setNewExtFree(false); }}
                      className="rounded-full border border-neutral-200 px-3 py-1 text-[11px] text-neutral-600 hover:border-neutral-300"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {extendedAppts.length === 0 && !showAddExt && (
                <p className="text-[11px] text-neutral-400">No extended weeks added yet.</p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                id="in-school-fee"
                type="checkbox"
                checked={inSchool}
                onChange={(e) => setInSchool(e.target.checked)}
                className="h-3 w-3 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-400"
              />
              <label htmlFor="in-school-fee" className="text-xs text-neutral-700">
                Include in-school support{" "}
                <span className="text-neutral-500">
                  ({priceLabel(pricing?.inSchoolFeeCents)} one-time)
                </span>
              </label>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-neutral-700">
                Additional months{" "}
                <span className="font-normal text-neutral-500">
                  (each month {priceLabel(pricing?.additionalMonthCents)})
                </span>
              </label>
              <input
                type="number"
                min={0}
                inputMode="numeric"
                value={additionalMonths}
                onChange={(e) =>
                  setAdditionalMonths(
                    Number.isNaN(Number(e.target.value)) ? 0 : Number(e.target.value),
                  )
                }
                className={`w-24 ${inputCls}`}
              />
            </div>
          </>
        )}

        {/* ─── Total ─── */}
        <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-emerald-800">Total owed</span>
            <span className="text-base font-semibold text-emerald-900">
              {pricingLoading ? "…" : currency.format(total)}
            </span>
          </div>
          {showExtendedAndAddOns && extendedAppts.length > 0 && (
            <div className="mt-1 space-y-0.5 text-[10px] text-emerald-700">
              {extendedAppts.filter((a) => !a.isFree).length > 0 && (
                <div>
                  {extendedAppts.filter((a) => !a.isFree).length} paid extended week
                  {extendedAppts.filter((a) => !a.isFree).length !== 1 ? "s" : ""}{" "}
                  (+{priceLabel((extendedAppts.filter((a) => !a.isFree).length) * (pricing?.extendedWeekPriceCents ?? 0))})
                </div>
              )}
              {extendedAppts.filter((a) => a.isFree).length > 0 && (
                <div>
                  {extendedAppts.filter((a) => a.isFree).length} free extended week
                  {extendedAppts.filter((a) => a.isFree).length !== 1 ? "s" : ""}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ═══════════ Payment mode toggle ═══════════ */}
        <div className="border-t border-dashed border-neutral-200 pt-3">
          <div className="mb-3 text-xs font-medium text-neutral-700">Payment mode</div>
          <div className="flex gap-2 rounded-lg bg-neutral-50 p-1">
            <button
              type="button"
              onClick={() => setPaymentMode("full")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                paymentMode === "full"
                  ? "bg-emerald-500 text-white"
                  : "bg-transparent text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              Pay in full
            </button>
            <button
              type="button"
              onClick={() => setPaymentMode("plan")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                paymentMode === "plan"
                  ? "bg-emerald-500 text-white"
                  : "bg-transparent text-neutral-700 hover:bg-neutral-100"
              }`}
            >
              Payment plan
              {savedPlans.length > 0 && (
                <span className="ml-1.5 inline-flex h-4 w-4 items-center justify-center rounded-full bg-white/30 text-[10px] font-bold">
                  {savedPlans.length}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* ═══════════ PAY IN FULL ═══════════ */}
        {paymentMode === "full" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-neutral-700">Invoice status</span>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isPaid
                    ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-100"
                    : "bg-amber-50 text-amber-700 ring-1 ring-amber-100"
                }`}
              >
                {isPaid ? "Paid" : "Unpaid"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isPaid}
                  onChange={(e) => setIsPaid(e.target.checked)}
                  className="h-3 w-3 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-400"
                />
                <span className="text-neutral-700">Mark as paid</span>
              </label>

              <div className="flex items-center gap-1">
                <span className="text-neutral-700">Method:</span>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className={inputCls}
                >
                  <option value="CASH">{paymentMethodLabel("CASH")}</option>
                  <option value="CHECK">{paymentMethodLabel("CHECK")}</option>
                  <option value="ZELLE">{paymentMethodLabel("ZELLE")}</option>
                  <option value="CREDIT_CARD">{paymentMethodLabel("CREDIT_CARD")}</option>
                  <option value="OTHER">{paymentMethodLabel("OTHER")}</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex flex-col gap-1">
                <span className="font-medium text-neutral-700">Send invoice to</span>
                <select
                  value={recipientChoice || ""}
                  onChange={(e) => setRecipientChoice(e.target.value)}
                  className={`w-full ${inputCls}`}
                >
                  {parents.filter((p) => p.email).map((p) => (
                    <option key={p.id ?? p.email!} value={p.email!}>
                      {p.fullName} ({p.email})
                    </option>
                  ))}
                  <option value="__custom">Custom email…</option>
                  {!parents.length && <option value="" disabled>No parent emails on file</option>}
                </select>
              </div>
              {recipientChoice === "__custom" && (
                <input
                  type="email"
                  value={customEmail}
                  onChange={(e) => setCustomEmail(e.target.value)}
                  placeholder="name@example.com"
                  className={`w-full ${inputCls}`}
                />
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-neutral-700">
                Invoice notes (optional)
              </label>
              <textarea
                value={invoiceNotes}
                onChange={(e) => setInvoiceNotes(e.target.value)}
                rows={2}
                className={`w-full ${inputCls}`}
                placeholder="e.g. Payment plan, check number, Zelle name…"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => saveInvoice()}
                disabled={saving || sending || !pricing}
                className="inline-flex items-center rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {saving ? "Saving…" : "Save invoice"}
              </button>
              <button
                type="button"
                onClick={handleSendInvoice}
                disabled={saving || sending || !pricing}
                className="inline-flex items-center rounded-full border border-emerald-200 bg-white px-3 py-1.5 text-xs font-medium text-emerald-700 shadow-sm transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-70"
              >
                {sending ? "Sending…" : "Save & send PDF"}
              </button>
              {invoiceId && (
                <span className="text-[11px] text-neutral-500">Invoice #{invoiceId}</span>
              )}
            </div>

            <div className="text-[11px] text-neutral-500">
              {isPaid ? "Marked as paid" : "Awaiting payment"}{" "}
              {paymentMethod && `via ${paymentMethodLabel(paymentMethod)}`}
              {effectiveRecipientEmail ? ` · To: ${effectiveRecipientEmail}` : ""}
            </div>
          </div>
        )}

        {/* ═══════════ PAYMENT PLAN ═══════════ */}
        {paymentMode === "plan" && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-700">Start date</label>
                <input
                  type="date"
                  value={planStartDate}
                  onChange={(e) => setPlanStartDate(e.target.value)}
                  className={`w-full ${inputCls}`}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-700">End date</label>
                <input
                  type="date"
                  value={planEndDate}
                  onChange={(e) => setPlanEndDate(e.target.value)}
                  className={`w-full ${inputCls}`}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-medium text-neutral-700">Installments</label>
                <input
                  type="number"
                  min={2}
                  max={24}
                  value={numberOfInstallments}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isNaN(v) && v >= 1) setNumberOfInstallments(v);
                  }}
                  className={`w-full ${inputCls}`}
                />
              </div>
            </div>

            {planId && (
              <button
                type="button"
                onClick={handleGenerateSchedule}
                className="text-[11px] font-medium text-emerald-700 hover:underline"
              >
                Regenerate schedule from current settings
              </button>
            )}

            <div className="space-y-2 text-xs">
              <div className="flex flex-col gap-1">
                <span className="font-medium text-neutral-700">Send installment invoices to</span>
                <select
                  value={recipientChoice || ""}
                  onChange={(e) => setRecipientChoice(e.target.value)}
                  className={`w-full ${inputCls}`}
                >
                  {parents.filter((p) => p.email).map((p) => (
                    <option key={p.id ?? p.email!} value={p.email!}>
                      {p.fullName} ({p.email})
                    </option>
                  ))}
                  <option value="__custom">Custom email…</option>
                  {!parents.length && <option value="" disabled>No parent emails on file</option>}
                </select>
              </div>
              {recipientChoice === "__custom" && (
                <input
                  type="email"
                  value={customEmail}
                  onChange={(e) => setCustomEmail(e.target.value)}
                  placeholder="name@example.com"
                  className={`w-full ${inputCls}`}
                />
              )}
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-medium text-neutral-700">
                Plan notes (optional)
              </label>
              <textarea
                value={planNotes}
                onChange={(e) => setPlanNotes(e.target.value)}
                rows={2}
                className={`w-full ${inputCls}`}
                placeholder="e.g. Agreed to 3-month plan starting January…"
              />
            </div>

            {/* ─── Installment schedule ─── */}
            {installments.length > 0 && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-neutral-700">
                    Payment schedule ({installments.length} installments)
                  </span>
                  <span className="text-[11px] text-neutral-500">
                    {paidInstallments.length}/{installments.length} paid ·{" "}
                    {currency.format(remainingCents / 100)} remaining
                  </span>
                </div>

                {/* Running total validation */}
                <div
                  className={`mb-2 rounded px-2 py-1.5 text-[11px] font-medium ${
                    sumMatchesTotal
                      ? "bg-emerald-50 text-emerald-800"
                      : "bg-red-50 text-red-800"
                  }`}
                >
                  {sumMatchesTotal ? (
                    "✓ Installment amounts match the total"
                  ) : (
                    <>
                      Sum: {currency.format(installmentSum / 100)} / Expected:{" "}
                      {currency.format(totalCents / 100)} —{" "}
                      {sumDiff > 0 ? "over" : "under"} by{" "}
                      {currency.format(Math.abs(sumDiff) / 100)}
                    </>
                  )}
                </div>

                <div className="mb-2">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{
                        width: `${installments.length > 0 ? (paidInstallments.length / installments.length) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
                  {installments.map((inst, index) => (
                    <li
                      key={inst.id ?? `new-${index}`}
                      className={`rounded-lg border px-3 py-2 ${
                        inst.isPaid
                          ? "border-emerald-100 bg-emerald-50/50"
                          : "border-neutral-100 bg-neutral-50/80"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-neutral-900">
                            #{inst.installmentNumber}
                          </span>
                          {/* Editable amount */}
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-neutral-400">$</span>
                            <input
                              type="number"
                              min={0}
                              step={1}
                              value={Math.round(inst.amountCents / 100)}
                              onChange={(e) => {
                                const dollars = Number(e.target.value);
                                if (!Number.isNaN(dollars) && dollars >= 0) {
                                  updateInstallment(index, { amountCents: Math.round(dollars * 100) });
                                }
                              }}
                              className="w-20 rounded border border-neutral-200 bg-white px-1.5 py-0.5 text-xs font-medium text-neutral-900 focus:border-emerald-400 focus:outline-none focus:ring-1 focus:ring-emerald-300"
                              title="Edit amount"
                            />
                          </div>
                          <span className="text-[11px] text-neutral-500">
                            Due {formatDate(inst.dueDate)}
                          </span>
                        </div>

                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${statusBadge(inst.status, inst.isPaid)}`}
                        >
                          {statusLabel(inst.status, inst.isPaid)}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                        <label className="flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={inst.isPaid}
                            onChange={() => toggleInstallmentPaid(index)}
                            className="h-3 w-3 rounded border-neutral-300 text-emerald-600 focus:ring-emerald-400"
                          />
                          <span className="text-neutral-700">Paid</span>
                        </label>

                        <select
                          value={inst.paymentMethod ?? ""}
                          onChange={(e) =>
                            updateInstallment(index, {
                              paymentMethod: (e.target.value || null) as PaymentMethod | null,
                            })
                          }
                          className="rounded-md border border-neutral-200 bg-white px-1.5 py-0.5 text-[11px] focus:border-emerald-400 focus:outline-none"
                        >
                          <option value="">Method…</option>
                          <option value="CASH">Cash</option>
                          <option value="CHECK">Check</option>
                          <option value="ZELLE">Zelle</option>
                          <option value="CREDIT_CARD">Credit card</option>
                          <option value="OTHER">Other</option>
                        </select>

                        {/* Due date override */}
                        <input
                          type="date"
                          value={inst.dueDate}
                          onChange={(e) => updateInstallment(index, { dueDate: e.target.value })}
                          className="rounded border border-neutral-200 bg-white px-1.5 py-0.5 text-[11px] focus:border-emerald-400 focus:outline-none"
                          title="Override due date"
                        />

                        <button
                          type="button"
                          onClick={() => sendInstallmentInvoice(index)}
                          disabled={sending || !inst.id}
                          className="inline-flex items-center rounded-full border border-emerald-200 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
                          title={!inst.id ? "Save the plan first" : undefined}
                        >
                          {inst.invoiceSentAt ? "Resend" : "Send invoice"}
                        </button>

                        {inst.invoiceSentAt && (
                          <span className="text-[10px] text-neutral-400">
                            Sent {formatDate(inst.invoiceSentAt.slice(0, 10))}
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {installments.length === 0 && planStartDate && planEndDate && (
              <div className="rounded-lg border border-dashed border-neutral-200 px-3 py-4 text-center text-xs text-neutral-500">
                Set a start date, end date, and number of installments to generate the schedule.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  if (!sumMatchesTotal) {
                    setShowSumMismatchModal(true);
                  } else {
                    savePaymentPlan();
                  }
                }}
                disabled={saving || !pricing || installments.length === 0}
                className="inline-flex items-center rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-70"
                title={installments.length === 0 ? "Generate a schedule first" : undefined}
              >
                {saving ? "Saving…" : planId ? "Update plan" : "Save payment plan"}
              </button>
              {planId && (
                <span className="text-[11px] text-neutral-500">Plan #{planId}</span>
              )}
            </div>
          </div>
        )}

        {statusMessage && <p className="text-[11px] text-emerald-700">{statusMessage}</p>}
        {errorMessage && <p className="text-[11px] text-red-600">{errorMessage}</p>}
      </div>

      {showSumMismatchModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/40 p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setShowSumMismatchModal(false); }}
        >
          <div className="my-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-base font-bold" style={{ color: "var(--brand-navy)" }}>
              Installment total mismatch
            </h2>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>
              The installment amounts sum to{" "}
              <span className="font-semibold" style={{ color: "var(--brand-navy)" }}>
                {currency.format(installmentSum / 100)}
              </span>
              , but the expected total is{" "}
              <span className="font-semibold" style={{ color: "var(--brand-navy)" }}>
                {currency.format(totalCents / 100)}
              </span>{" "}
              ({sumDiff > 0 ? "over" : "under"} by {currency.format(Math.abs(sumDiff) / 100)}).
              Save anyway?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setShowSumMismatchModal(false)}
                className="rounded-xl border px-4 py-2 text-sm font-medium transition hover:bg-neutral-50"
                style={{ borderColor: "var(--border)", color: "var(--brand-navy)" }}
              >
                Cancel
              </button>
              <button
                onClick={() => { setShowSumMismatchModal(false); savePaymentPlan(); }}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
              >
                Save anyway
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
