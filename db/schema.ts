import { pgTable, foreignKey, serial, integer, varchar, date, text, timestamp, boolean, unique, pgEnum } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const consultationChannel = pgEnum("consultation_channel", [
  "PHONE",
  "VIDEO",
  "IN_PERSON",
  "EMAIL",
  "OTHER",
]);
export type ConsultationChannel =
  (typeof consultationChannel.enumValues)[number];

export const consultationContactRole = pgEnum("consultation_contact_role", [
  "PARENT",
  "TEACHER",
  "PRINCIPAL",
  "OTHER",
]);
export type ConsultationContactRole =
  (typeof consultationContactRole.enumValues)[number];

export const installmentStatus = pgEnum("installment_status", [
  "PENDING",
  "SENT",
  "PAID",
  "OVERDUE",
]);
export type InstallmentStatus =
  (typeof installmentStatus.enumValues)[number];

export const level = pgEnum("level", ["LEVEL1", "LEVEL2"]);
export type Level = (typeof level.enumValues)[number];

export const paymentMethod = pgEnum("payment_method", [
  "CASH",
  "CHECK",
  "ZELLE",
  "CREDIT_CARD",
  "OTHER",
]);
export type PaymentMethod = (typeof paymentMethod.enumValues)[number];

export const programType = pgEnum("program_type", [
  "FULL",
  "LETTERS",
  "CODE_METHOD",
]);
export type ProgramType = (typeof programType.enumValues)[number];

export const relation = pgEnum("relation", [
  "MOTHER",
  "FATHER",
  "GUARDIAN",
  "OTHER",
]);
export type Relation = (typeof relation.enumValues)[number];



export const paymentPlans = pgTable("payment_plans", {
	id: serial().primaryKey().notNull(),
	studentId: integer("student_id").notNull(),
	enrollmentId: integer("enrollment_id"),
	programType: programType("program_type").notNull(),
	totalAmountCents: integer("total_amount_cents").notNull(),
	currency: varchar({ length: 3 }).default('USD').notNull(),
	numberOfInstallments: integer("number_of_installments").notNull(),
	startDate: date("start_date").notNull(),
	endDate: date("end_date").notNull(),
	notes: text(),
	recipientEmail: varchar("recipient_email", { length: 200 }),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [students.id],
			name: "payment_plans_student_id_students_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.enrollmentId],
			foreignColumns: [enrollments.id],
			name: "payment_plans_enrollment_id_enrollments_id_fk"
		}).onDelete("set null"),
]);

export const installments = pgTable("installments", {
	id: serial().primaryKey().notNull(),
	paymentPlanId: integer("payment_plan_id").notNull(),
	installmentNumber: integer("installment_number").notNull(),
	amountCents: integer("amount_cents").notNull(),
	dueDate: date("due_date").notNull(),
	status: installmentStatus().default('PENDING').notNull(),
	isPaid: boolean("is_paid").default(false).notNull(),
	paymentMethod: paymentMethod("payment_method"),
	paidAt: timestamp("paid_at", { withTimezone: true }),
	invoiceSentAt: timestamp("invoice_sent_at", { withTimezone: true }),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.paymentPlanId],
			foreignColumns: [paymentPlans.id],
			name: "installments_payment_plan_id_payment_plans_id_fk"
		}).onDelete("cascade"),
]);

export const parents = pgTable("parents", {
	id: serial().primaryKey().notNull(),
	fullName: varchar("full_name", { length: 120 }).notNull(),
	email: varchar({ length: 200 }).notNull(),
	phone: varchar({ length: 50 }),
	timeZone: varchar("time_zone", { length: 64 }).default('America/Los_Angeles').notNull(),
	leadId: integer("lead_id"),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	unique("parents_email_unique").on(table.email),
	foreignKey({
		columns: [table.leadId],
		foreignColumns: [leads.id],
		name: "parents_lead_id_leads_id_fk",
	}).onDelete("set null"),
]);

export const students = pgTable("students", {
	id: serial().primaryKey().notNull(),
	parentId: integer("parent_id").notNull(),
	fullName: varchar("full_name", { length: 120 }).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [parents.id],
			name: "students_parent_id_parents_id_fk"
		}).onDelete("cascade"),
]);

export const users = pgTable("users", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 120 }),
	email: varchar({ length: 200 }).notNull(),
	emailVerified: timestamp("email_verified", { withTimezone: true }),
	image: text(),
	passwordHash: text("password_hash"),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	unique("users_email_unique").on(table.email),
]);

export const programTopics = pgTable("program_topics", {
	id: serial().primaryKey().notNull(),
	programType: programType("program_type").notNull(),
	level: level(),
	label: varchar({ length: 80 }).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const studentParents = pgTable("student_parents", {
	id: serial().primaryKey().notNull(),
	studentId: integer("student_id").notNull(),
	parentId: integer("parent_id").notNull(),
	relation: relation().default('GUARDIAN').notNull(),
}, (table) => [
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [students.id],
			name: "student_parents_student_id_students_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.parentId],
			foreignColumns: [parents.id],
			name: "student_parents_parent_id_parents_id_fk"
		}).onDelete("cascade"),
]);

export const sessions = pgTable("sessions", {
	id: serial().primaryKey().notNull(),
	studentId: integer("student_id").notNull(),
	at: timestamp({ withTimezone: true }).notNull(),
	topicOneWord: varchar("topic_one_word", { length: 50 }).notNull(),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [students.id],
			name: "sessions_student_id_students_id_fk"
		}).onDelete("cascade"),
]);

export const enrollments = pgTable("enrollments", {
	id: serial().primaryKey().notNull(),
	studentId: integer("student_id").notNull(),
	level: level().notNull(),
	programType: programType("program_type").default('FULL').notNull(),
	startDate: date("start_date").notNull(),
	endDate: date("end_date").notNull(),
	reminderWeek8Sent: boolean("reminder_week8_sent").default(false).notNull(),
	isDigital: boolean("is_digital").default(false).notNull(),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [students.id],
			name: "enrollments_student_id_students_id_fk"
		}).onDelete("cascade"),
]);

export const appointments = pgTable("appointments", {
	id: serial().primaryKey().notNull(),
	studentId: integer("student_id").notNull(),
	startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
	endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
	status: varchar({ length: 20 }).default('confirmed').notNull(),
	sessionNumber: integer("session_number"),
	isExtended: boolean("is_extended").default(false).notNull(),
	extendedIsFree: boolean("extended_is_free").default(false).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [students.id],
			name: "appointments_student_id_students_id_fk"
		}).onDelete("cascade"),
]);

export const invoices = pgTable("invoices", {
	id: serial().primaryKey().notNull(),
	studentId: integer("student_id").notNull(),
	enrollmentId: integer("enrollment_id"),
	programType: programType("program_type").notNull(),
	amountCents: integer("amount_cents").notNull(),
	currency: varchar({ length: 3 }).default('USD').notNull(),
	isPaid: boolean("is_paid").default(false).notNull(),
	paymentMethod: paymentMethod("payment_method"),
	notes: text(),
	recipientEmail: varchar("recipient_email", { length: 200 }),
	issuedAt: timestamp("issued_at", { withTimezone: true }).defaultNow().notNull(),
	paidAt: timestamp("paid_at", { withTimezone: true }),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
	paymentPlanId: integer("payment_plan_id"),
}, (table) => [
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [students.id],
			name: "invoices_student_id_students_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.enrollmentId],
			foreignColumns: [enrollments.id],
			name: "invoices_enrollment_id_enrollments_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.paymentPlanId],
			foreignColumns: [paymentPlans.id],
			name: "invoices_payment_plan_id_payment_plans_id_fk"
		}).onDelete("set null"),
]);

export const consultationContacts = pgTable("consultation_contacts", {
	id: serial().primaryKey().notNull(),
	fullName: varchar("full_name", { length: 200 }).notNull(),
	role: consultationContactRole().default('PARENT').notNull(),
	phone: varchar({ length: 50 }).notNull(),
	email: varchar({ length: 200 }),
	studentId: integer("student_id"),
	notes: text(),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [students.id],
			name: "consultation_contacts_student_id_students_id_fk"
		}).onDelete("set null"),
]);

export const consultations = pgTable("consultations", {
	id: serial().primaryKey().notNull(),
	contactId: integer("contact_id").notNull(),
	studentId: integer("student_id"),
	leadId: integer("lead_id"),
	occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
	channel: consultationChannel().default('PHONE').notNull(),
	summary: varchar({ length: 200 }),
	notes: text(),
	followUpAt: timestamp("follow_up_at", { withTimezone: true}),
	followUpCompleted: boolean("follow_up_completed").default(false).notNull(),
	followUpCompletedAt: timestamp("follow_up_completed_at", { withTimezone: true }),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	foreignKey({
			columns: [table.contactId],
			foreignColumns: [consultationContacts.id],
			name: "consultations_contact_id_consultation_contacts_id_fk"
		}).onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [students.id],
			name: "consultations_student_id_students_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.leadId],
			foreignColumns: [leads.id],
			name: "consultations_lead_id_leads_id_fk"
		}).onDelete("set null"),
]);

export const pricingSettings = pgTable("pricing_settings", {
	id: serial().primaryKey().notNull(),
	fullPriceCents: integer("full_price_cents").default(270000).notNull(),
	lettersPriceCents: integer("letters_price_cents").default(47500).notNull(),
	extendedWeekPriceCents: integer("extended_week_price_cents").default(24000).notNull(),
	inSchoolFeeCents: integer("in_school_fee_cents").default(48000).notNull(),
	additionalMonthCents: integer("additional_month_cents").default(55000).notNull(),
	codeMethodPriceCents: integer("code_method_price_cents").default(58000).notNull(),
	updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const programs = pgTable("programs", {
	id: serial().primaryKey().notNull(),
	programType: programType("program_type").notNull(),
	displayName: text("display_name").notNull(),
	basePriceCents: integer("base_price_cents").default(0).notNull(),
	discountCents: integer("discount_cents").default(0).notNull(),
	isActive: boolean("is_active").default(true).notNull(),
	createdAt: timestamp("created_at").defaultNow().notNull(),
	updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
	unique("programs_program_type_key").on(table.programType),
]);

export const leadStatus = pgEnum("lead_status", [
	"NEW",
	"LEFT_A_MESSAGE",
	"CONSULTED",
	"CONSULTATION_SCHEDULED",
	"ENROLLED",
	"NOT_INTERESTED",
]);
export type LeadStatus = (typeof leadStatus.enumValues)[number];

export const leadInquiryType = pgEnum("lead_inquiry_type", [
	"PARENT",
	"SCHOOL",
]);
export type LeadInquiryType = (typeof leadInquiryType.enumValues)[number];

export const leads = pgTable("leads", {
	id: serial().primaryKey().notNull(),
	name: varchar({ length: 200 }).notNull(),
	email: varchar({ length: 200 }).notNull(),
	phone: varchar({ length: 50 }),
	referralSource: varchar("referral_source", { length: 200 }).notNull(),
	message: text(),
	notes: text(),
	status: leadStatus().default("NEW").notNull(),
	inquiryType: leadInquiryType("inquiry_type").default("PARENT").notNull(),
	leadSource: varchar("lead_source", { length: 50 }),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const pageViews = pgTable("page_views", {
	id: serial().primaryKey().notNull(),
	path: varchar({ length: 500 }).notNull(),
	referrer: varchar({ length: 1000 }),
	referrerDomain: varchar("referrer_domain", { length: 200 }),
	userAgent: text("user_agent"),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/**
 * Single-row settings for the public consultation booking calendar.
 * `weeklyHours` is JSON: { "0": ["10:00-13:00"], "1": ["10:00-14:00", "19:00-21:00"], ... }
 * keyed by weekday (0 = Sunday) in the booking time zone. `blockedDates` is a
 * JSON array of "YYYY-MM-DD" days with no bookings.
 */
export const bookingSettings = pgTable("booking_settings", {
	id: serial().primaryKey().notNull(),
	isEnabled: boolean("is_enabled").default(true).notNull(),
	weeklyHours: text("weekly_hours").notNull(),
	slotMinutes: integer("slot_minutes").default(30).notNull(),
	weeklyCap: integer("weekly_cap").default(10).notNull(),
	minNoticeHours: integer("min_notice_hours").default(12).notNull(),
	horizonDays: integer("horizon_days").default(21).notNull(),
	blockedDates: text("blocked_dates").default("[]").notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/** A consultation booked by a visitor through the public booking calendar. */
export const consultationBookings = pgTable("consultation_bookings", {
	id: serial().primaryKey().notNull(),
	consultationId: integer("consultation_id"),
	leadId: integer("lead_id"),
	inquiryType: varchar("inquiry_type", { length: 20 }).notNull(),
	name: varchar({ length: 200 }).notNull(),
	email: varchar({ length: 200 }).notNull(),
	phone: varchar({ length: 50 }).notNull(),
	startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
	endsAt: timestamp("ends_at", { withTimezone: true }).notNull(),
	bookerTimeZone: varchar("booker_time_zone", { length: 64 }),
	cancelToken: varchar("cancel_token", { length: 64 }).notNull(),
	canceledAt: timestamp("canceled_at", { withTimezone: true }),
	reminderSentAt: timestamp("reminder_sent_at", { withTimezone: true }),
	createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (table) => [
	unique("consultation_bookings_cancel_token_key").on(table.cancelToken),
	foreignKey({
			columns: [table.consultationId],
			foreignColumns: [consultations.id],
			name: "consultation_bookings_consultation_id_fk"
		}).onDelete("set null"),
	foreignKey({
			columns: [table.leadId],
			foreignColumns: [leads.id],
			name: "consultation_bookings_lead_id_fk"
		}).onDelete("set null"),
]);
