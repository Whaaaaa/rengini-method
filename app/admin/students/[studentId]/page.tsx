import { notFound } from "next/navigation";
import { db } from "@/db";
import {
  students,
  enrollments,
  sessions,
  parents,
  studentParents,
  invoices,
  paymentPlans,
  installments,
  appointments,
  type ProgramType,
} from "@/db/schema";
import { eq, desc, and } from "drizzle-orm";
import ProgramCalculator from "./ProgramCalculator";
import TopNav from "../../parts/TopNav";
import FinancialSummary from "./FinancialSummary";
import DeleteStudentButton from "./DeleteStudentButton";
import EnrollAgainButton from "./EnrollAgainButton";
import CompleteProgramButton from "./CompleteProgramButton";
import { requirePageUser } from "@/lib/authz";
export const dynamic = "force-dynamic";

const tz = "America/Los_Angeles";

type ParentContact = {
  id: number;
  fullName: string;
  email: string;
};

function normalizeProgramType(raw?: string | null): string {
  if (!raw) return "Unknown program";
  if (raw === "FULL") return "Full Program";
  if (raw === "LETTERS") return "Just Letters";
  if (raw === "CODE_METHOD") return "Code Method";
  return raw
    .toLowerCase()
    .split(/[_\s]+/)
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1) : ""))
    .join(" ");
}

export default async function StudentPage(props: any) {
  const user = await requirePageUser();
  const params = await props.params;
  const studentId = Number(params.studentId);
  if (Number.isNaN(studentId)) notFound();

  // 1️⃣ Core student
  const [student] = await db
    .select({
      id: students.id,
      fullName: students.fullName,
      createdAt: students.createdAt,
    })
    .from(students)
    .where(eq(students.id, studentId));

  if (!student) notFound();

  // 2️⃣ Parents / guardians
  const parentRows = await db
    .select({
      parentId: parents.id,
      fullName: parents.fullName,
      email: parents.email,
      phone: parents.phone,
      relation: studentParents.relation,
    })
    .from(studentParents)
    .leftJoin(parents, eq(studentParents.parentId, parents.id))
    .where(eq(studentParents.studentId, studentId));

  const parentContacts: ParentContact[] = parentRows
    .filter((p) => p.parentId !== null && p.fullName && p.email)
    .map((p) => ({
      id: p.parentId as number,
      fullName: p.fullName as string,
      email: p.email as string,
    }));

  // 3️⃣ Enrollments
  const enrollmentRows = await db
    .select({
      id: enrollments.id,
      level: enrollments.level,
      programType: enrollments.programType,
      startDate: enrollments.startDate,
      endDate: enrollments.endDate,
    })
    .from(enrollments)
    .where(eq(enrollments.studentId, studentId));

  // 4️⃣ Sessions
  const sessionRows = await db
    .select({
      id: sessions.id,
      at: sessions.at,
      topicOneWord: sessions.topicOneWord,
      notes: sessions.notes,
    })
    .from(sessions)
    .where(eq(sessions.studentId, studentId));

  // 5️⃣ Invoices (including paymentPlanId for financial summary)
  const invoiceRows =
    await db
          .select({
            id: invoices.id,
            amountCents: invoices.amountCents,
            programType: invoices.programType,
            isPaid: invoices.isPaid,
            paymentMethod: invoices.paymentMethod,
            createdAt: invoices.createdAt,
            notes: invoices.notes,
            paymentPlanId: invoices.paymentPlanId,
          })
          .from(invoices)
          .where(eq(invoices.studentId, studentId))
          .orderBy(desc(invoices.createdAt));

  // 6️⃣ Appointments (scheduled sessions), joined with any logged session
  // for the same student + start time so we know which are already completed.
  const appointmentRows = await db
    .select({
      id: appointments.id,
      startsAt: appointments.startsAt,
      endsAt: appointments.endsAt,
      status: appointments.status,
      isExtended: appointments.isExtended,
      extendedIsFree: appointments.extendedIsFree,
      topicOneWord: sessions.topicOneWord,
      notes: sessions.notes,
    })
    .from(appointments)
    .leftJoin(
      sessions,
      and(
        eq(sessions.studentId, appointments.studentId),
        eq(sessions.at, appointments.startsAt),
      ),
    )
    .where(eq(appointments.studentId, studentId))
    .orderBy(appointments.startsAt);

  const extendedApptRows = appointmentRows.filter((a) => a.isExtended);

  // 7️⃣ Payment plans + installments
  const plansWithInstallments =
    await (async () => {
          const planRows = await db
            .select()
            .from(paymentPlans)
            .where(eq(paymentPlans.studentId, studentId))
            .orderBy(desc(paymentPlans.createdAt));

          return Promise.all(
            planRows.map(async (plan) => {
              const instRows = await db
                .select()
                .from(installments)
                .where(eq(installments.paymentPlanId, plan.id))
                .orderBy(installments.installmentNumber);

              return {
                id: plan.id,
                programType: plan.programType,
                totalAmountCents: plan.totalAmountCents,
                numberOfInstallments: plan.numberOfInstallments,
                startDate: plan.startDate,
                endDate: plan.endDate,
                notes: plan.notes,
                recipientEmail: plan.recipientEmail,
                createdAt: plan.createdAt?.toISOString() ?? null,
                installments: instRows.map((inst) => ({
                  id: inst.id,
                  installmentNumber: inst.installmentNumber,
                  amountCents: inst.amountCents,
                  dueDate: inst.dueDate as string,
                  status: inst.status,
                  isPaid: inst.isPaid,
                  paymentMethod: inst.paymentMethod,
                  paidAt: inst.paidAt?.toISOString() ?? null,
                  invoiceSentAt: inst.invoiceSentAt?.toISOString() ?? null,
                  notes: inst.notes,
                })),
              };
            }),
          );
        })();

  // Derived stats
  const totalSessions = sessionRows.length;
  const lastSession = sessionRows
    .slice()
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .at(-1);

  // Merge appointments (scheduled) with logged sessions (completed) into one
  // timeline, keyed by start time so each real-world session appears once.
  type SessionItem = {
    key: string;
    at: Date;
    kind: "completed" | "scheduled" | "canceled";
    topicOneWord: string | null;
    notes: string | null;
  };

  const apptTimestamps = new Set(appointmentRows.map((a) => a.startsAt.getTime()));

  const sessionItems: SessionItem[] = [
    ...appointmentRows.map((a) => {
      const isLogged = !!(a.topicOneWord || a.notes);
      return {
        key: `appt-${a.id}`,
        at: a.startsAt,
        kind: (a.status === "canceled"
          ? "canceled"
          : isLogged
          ? "completed"
          : "scheduled") as SessionItem["kind"],
        topicOneWord: a.topicOneWord,
        notes: a.notes,
      };
    }),
    // Logged sessions with no matching appointment (legacy/manual entries)
    ...sessionRows
      .filter((s) => !apptTimestamps.has(s.at.getTime()))
      .map((s) => ({
        key: `session-${s.id}`,
        at: s.at,
        kind: "completed" as const,
        topicOneWord: s.topicOneWord,
        notes: s.notes,
      })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const today = new Date().toISOString().slice(0, 10);
  const hasActiveEnrollment = enrollmentRows.some((e) => e.endDate >= today);
  const pendingSessionCount = sessionItems.filter(
    (i) => i.kind === "scheduled",
  ).length;

  const primaryProgramType: ProgramType =
    (enrollmentRows.find((e) => e.programType === "FULL")?.programType ??
      enrollmentRows[0]?.programType ??
      "FULL") as ProgramType;

  const fmtDate = (d: Date) =>
    new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeZone: tz,
    }).format(d);

  const fmtDateTime = (d: Date) =>
    new Intl.DateTimeFormat("en-US", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: tz,
    }).format(d);

  // Serialize invoices for client components (convert Dates to strings)
  const serializedInvoices = invoiceRows.map((inv) => ({
    id: inv.id,
    amountCents: inv.amountCents,
    programType: inv.programType as string,
    isPaid: inv.isPaid,
    paymentMethod: inv.paymentMethod ?? null,
    createdAt: inv.createdAt.toISOString(),
    notes: inv.notes ?? null,
    paymentPlanId: inv.paymentPlanId ?? null,
  }));

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <TopNav />

      <div className="mx-auto w-full max-w-5xl space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
              {student.fullName}
            </h1>
            <p className="mt-1 text-sm font-medium" style={{ color: "var(--muted)" }}>
              {"Student profile, enrollments, sessions, and payment info."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div
                className="rounded-full px-3 py-1 shadow-sm"
                style={{ background: "#fff", border: "1.5px solid var(--border)", color: "var(--muted)" }}
              >
                <span className="font-semibold" style={{ color: "var(--brand-navy)" }}>
                  {totalSessions}
                </span>{" "}
                sessions logged
              </div>
              {lastSession && (
                <div
                  className="rounded-full px-3 py-1 shadow-sm"
                  style={{ background: "#fff", border: "1.5px solid var(--border)", color: "var(--muted)" }}
                >
                  Last session:{" "}
                  <span className="font-semibold" style={{ color: "var(--brand-navy)" }}>
                    {fmtDateTime(lastSession.at)}
                  </span>
                </div>
              )}
            </div>
            {hasActiveEnrollment && (
              <CompleteProgramButton
                studentId={student.id}
                studentName={student.fullName}
                pendingCount={pendingSessionCount}
              />
            )}
            <DeleteStudentButton
              studentId={student.id}
              studentName={student.fullName}
            />
          </div>
        </header>

        {/* Two-column layout */}
        <div
          className={
            "grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
          }
        >
          {/* Left: people + enrollments + sessions */}
          <div className="space-y-6">
            {/* Parents / guardians */}
            <section
              className="rounded-2xl p-4 shadow-sm"
              style={{ background: "#fff", border: "1.5px solid var(--border)" }}
            >
              <h2 className="mb-2 text-sm font-semibold" style={{ color: "var(--brand-navy)" }}>
                Parents / guardians
              </h2>
              {parentRows.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  No parent/guardian information on file yet.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {parentRows.map((p) => (
                    <li
                      key={p.parentId ?? `${p.fullName}-${p.email}`}
                      className="rounded-lg px-3 py-2"
                      style={{ background: "#f8fafc", border: "1px solid var(--border)" }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium" style={{ color: "var(--brand-navy)" }}>
                          {p.fullName}
                        </span>
                        <span className="text-[11px] uppercase" style={{ color: "var(--muted)" }}>
                          {p.relation.toLowerCase()}
                        </span>
                      </div>
                      <div className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                        {p.email}
                        {p.phone ? ` · ${p.phone}` : ""}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Enrollments */}
            <section
              className="rounded-2xl p-4 shadow-sm"
              style={{ background: "#fff", border: "1.5px solid var(--border)" }}
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold" style={{ color: "var(--brand-navy)" }}>
                  Enrollments
                </h2>
                <EnrollAgainButton studentId={student.id} />
              </div>
              {enrollmentRows.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  No enrollments yet for this student.
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {enrollmentRows.map((e) => {
                    const start = fmtDate(
                      new Date(String(e.startDate) + "T00:00:00.000Z"),
                    );
                    const end = fmtDate(
                      new Date(String(e.endDate) + "T00:00:00.000Z"),
                    );
                    return (
                      <li
                        key={e.id}
                        className="rounded-lg px-3 py-2"
                        style={{ background: "#f8fafc", border: "1px solid var(--border)" }}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium" style={{ color: "var(--brand-navy)" }}>
                            {normalizeProgramType(e.programType)}
                            {(e.programType === "FULL" ||
                              e.programType === "LETTERS") && (
                              <>
                                {" "}
                                ·{" "}
                                {e.level === "LEVEL1" ? "Level 1" : "Level 2"}
                              </>
                            )}
                          </span>
                          <span style={{ color: "var(--muted)" }}>
                            {start} – {end}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Sessions */}
            <section
              className="rounded-2xl p-4 shadow-sm"
              style={{ background: "#fff", border: "1.5px solid var(--border)" }}
            >
              <h2 className="mb-2 text-sm font-semibold" style={{ color: "var(--brand-navy)" }}>
                All sessions
              </h2>
              {sessionItems.length === 0 ? (
                <p className="text-xs" style={{ color: "var(--muted)" }}>
                  No sessions scheduled or logged yet.
                </p>
              ) : (
                <ul className="max-h-72 space-y-2 overflow-y-auto pr-1 text-sm">
                  {sessionItems.map((item) => {
                    const badge =
                      item.kind === "completed"
                        ? {
                            label: "Completed",
                            classes:
                              "bg-emerald-50 text-emerald-700 ring-emerald-100",
                          }
                        : item.kind === "scheduled"
                        ? {
                            label: "Scheduled",
                            classes: "bg-sky-50 text-sky-700 ring-sky-100",
                          }
                        : {
                            label: "Canceled",
                            classes:
                              "bg-neutral-100 text-neutral-500 ring-neutral-200",
                          };

                    return (
                      <li
                        key={item.key}
                        className={`rounded-lg px-3 py-2 ${
                          item.kind === "canceled" ? "opacity-70" : ""
                        }`}
                        style={{ background: "#f8fafc", border: "1px solid var(--border)" }}
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${badge.classes}`}
                          >
                            {badge.label}
                          </span>
                          <span style={{ color: "var(--muted)" }}>
                            {fmtDateTime(item.at)}
                          </span>
                        </div>
                        {item.kind === "completed" ? (
                          <>
                            <p className="mt-1 text-sm font-medium" style={{ color: "var(--brand-navy)" }}>
                              {item.topicOneWord}
                            </p>
                            {item.notes && (
                              <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                                {item.notes}
                              </p>
                            )}
                          </>
                        ) : (
                          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                            {item.kind === "scheduled"
                              ? "Upcoming — not yet logged"
                              : "This session was canceled"}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Right: financial summary + program calculator */}
          {(
            <div className="space-y-4">
              <FinancialSummary
                invoices={serializedInvoices}
                plans={plansWithInstallments}
              />

              <ProgramCalculator
                defaultProgramType={primaryProgramType}
                studentId={student.id}
                parents={parentContacts}
                savedPlans={plansWithInstallments}
                extendedAppointments={extendedApptRows.map((a) => ({
                  id: a.id,
                  startsAt: a.startsAt.toISOString(),
                  isFree: a.extendedIsFree,
                }))}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
