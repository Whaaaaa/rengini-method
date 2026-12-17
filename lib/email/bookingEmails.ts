// lib/email/bookingEmails.ts
// Emails for the public booking calendar: confirmation (with calendar invite),
// reminder, and notices to the owner.

import nodemailer from "nodemailer";
import { BOOKING_TZ, formatWhen, type BookingRecord } from "@/lib/booking";

export const OWNER_EMAIL = "malky@masteringkriah.com";
const OWNER_PHONE = "(323) 627-5497";

const brand = {
  navy: "#1a3d6b",
  teal: "#6EC1E4",
  gold: "#e8a830",
  cream: "#fdfaf5",
  muted: "#5a6880",
  border: "rgba(26,61,107,0.10)",
};

function transporter() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: 465,
    secure: true,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function shell(badge: string, inner: string) {
  return `
  <div style="background:${brand.cream};padding:24px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif">
    <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:18px;overflow:hidden;border:1px solid ${brand.border}">
      <div style="background:linear-gradient(135deg, ${brand.teal} 0%, ${brand.navy} 100%);padding:28px 24px;text-align:center">
        <img src="https://masteringkriah.com/logo.png" alt="Rengini Method" style="height:64px;display:block;margin:0 auto 14px" />
        <span style="display:inline-block;background:rgba(255,255,255,0.18);color:#fff;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;border-radius:999px;padding:5px 12px">${badge}</span>
      </div>
      <div style="padding:24px 24px 26px;color:${brand.navy};font-size:14px;line-height:1.65">
        ${inner}
        <hr style="border:none;border-top:1px solid ${brand.border};margin:22px 0 16px" />
        <div style="font-size:13px;font-weight:700">Malky Shapiro</div>
        <div style="font-size:11px;color:${brand.muted}">Rengini Method · ${OWNER_PHONE}</div>
      </div>
    </div>
  </div>`;
}

function whenFor(b: BookingRecord) {
  const theirs = formatWhen(b.startsAt, b.bookerTimeZone ?? BOOKING_TZ);
  const ours = formatWhen(b.startsAt, BOOKING_TZ);
  return { theirs, ours, differs: theirs !== ours };
}

function whenBlock(b: BookingRecord) {
  const w = whenFor(b);
  return `
    <div style="background:${brand.cream};border:1px solid ${brand.border};border-radius:14px;padding:14px 16px;margin:0 0 16px">
      <div style="font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${brand.muted}">Your call</div>
      <div style="font-size:16px;font-weight:800;margin-top:4px">${esc(w.theirs)}</div>
      ${w.differs ? `<div style="font-size:12px;color:${brand.muted}">(${esc(w.ours)})</div>` : ""}
      <div style="font-size:13px;margin-top:6px">Malky will call you at <strong>${esc(b.phone)}</strong>.</div>
    </div>`;
}

const PARENT_PREP = `
  <p style="margin:0 0 10px"><strong>One step before our call:</strong> have your child read three Pesukim of Chumash or Tehillim that they are unfamiliar with, and send the video to ${OWNER_EMAIL} or via WhatsApp to ${OWNER_PHONE}.</p>
  <ul style="margin:0 0 16px;padding-left:18px">
    <li>Tell your child this is not a test. It simply shows us how to make Hebrew reading easier for them.</li>
    <li>Mention the child's age and the exact passage they are reading.</li>
    <li>Make sure the child's face is visible in the video.</li>
    <li>There is no commitment involved in this assessment or the consultation.</li>
  </ul>`;

function ics(b: BookingRecord, method: "REQUEST" | "CANCEL") {
  const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rengini Method//Booking//EN",
    `METHOD:${method}`,
    "BEGIN:VEVENT",
    `UID:booking-${b.id}@masteringkriah.com`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(b.startsAt)}`,
    `DTEND:${stamp(b.endsAt)}`,
    `SUMMARY:Free consultation with Malky Shapiro (Rengini Method)`,
    `DESCRIPTION:Malky will call you at ${b.phone}. Questions? ${OWNER_PHONE}`,
    `ORGANIZER;CN=Malky Shapiro:mailto:${OWNER_EMAIL}`,
    method === "CANCEL" ? "STATUS:CANCELLED" : "STATUS:CONFIRMED",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

export async function sendBookingConfirmation(b: BookingRecord, origin: string) {
  const cancelUrl = `${origin}/book/${b.cancelToken}`;
  const html = shell(
    "You're booked",
    `
    <p style="margin:0 0 14px;font-weight:700">Hi ${esc(b.name)},</p>
    <p style="margin:0 0 14px">Thank you for booking your free consultation. I'm looking forward to hearing about your child.</p>
    ${whenBlock(b)}
    ${PARENT_PREP}
    <p style="margin:0;font-size:13px">Need a different time? <a href="${cancelUrl}" style="color:${brand.navy}">Cancel or reschedule here</a>.</p>`,
  );
  await transporter().sendMail({
    from: process.env.SMTP_USER,
    to: b.email,
    subject: "Your free consultation is booked",
    html,
    text: `Hi ${b.name},\n\nYou're booked for ${whenFor(b).theirs}. Malky will call you at ${b.phone}.\n\nNeed a different time? ${cancelUrl}`,
    icalEvent: { method: "REQUEST", filename: "invite.ics", content: ics(b, "REQUEST") },
  });
}

export async function sendBookingReminder(b: BookingRecord, origin: string) {
  const cancelUrl = `${origin}/book/${b.cancelToken}`;
  const html = shell(
    "Reminder",
    `
    <p style="margin:0 0 14px;font-weight:700">Hi ${esc(b.name)},</p>
    <p style="margin:0 0 14px">A quick reminder about our call about your child's reading.</p>
    ${whenBlock(b)}
    <p style="margin:0 0 14px">If you haven't sent the reading video yet, please send it before we speak (${OWNER_EMAIL} or WhatsApp ${OWNER_PHONE}).</p>
    <p style="margin:0;font-size:13px">Can't make it? <a href="${cancelUrl}" style="color:${brand.navy}">Cancel or reschedule here</a> so someone else can have the spot.</p>`,
  );
  await transporter().sendMail({
    from: process.env.SMTP_USER,
    to: b.email,
    subject: `Reminder: your call with Malky, ${whenFor(b).theirs}`,
    html,
    text: `Hi ${b.name},\n\nReminder: your call is ${whenFor(b).theirs}. Malky will call you at ${b.phone}.\n\nCan't make it? ${cancelUrl}`,
  });
}

export async function sendBookingCancelledToBooker(b: BookingRecord, origin: string) {
  const rebook = `${origin}/#contact`;
  await transporter().sendMail({
    from: process.env.SMTP_USER,
    to: b.email,
    subject: "Your call has been cancelled",
    html: shell(
      "Cancelled",
      `<p style="margin:0 0 14px;font-weight:700">Hi ${esc(b.name)},</p>
       <p style="margin:0 0 14px">Your call on ${esc(whenFor(b).theirs)} has been cancelled.</p>
       <p style="margin:0"><a href="${rebook}" style="color:${brand.navy};font-weight:700">Choose a new time →</a></p>`,
    ),
    text: `Hi ${b.name},\n\nYour call on ${whenFor(b).theirs} has been cancelled. Choose a new time: ${rebook}`,
    icalEvent: { method: "CANCEL", filename: "cancel.ics", content: ics(b, "CANCEL") },
  });
}

export async function sendOwnerBookingNotice(b: BookingRecord, kind: "booked" | "cancelled", extra: { referralSource?: string; details?: string } = {}) {
  const label = "Parent consultation";
  const when = formatWhen(b.startsAt, BOOKING_TZ);
  const rows: [string, string][] = [
    ["Type", label],
    ["When", when],
    ["Name", b.name],
    ["Email", b.email],
    ["Phone", b.phone],
    ...(extra.referralSource ? ([["Heard about us", extra.referralSource]] as [string, string][]) : []),
    ...(extra.details ? ([["Details", extra.details]] as [string, string][]) : []),
  ];
  await transporter().sendMail({
    from: process.env.SMTP_USER,
    to: OWNER_EMAIL,
    subject: kind === "booked" ? `New booking: ${b.name}, ${when}` : `Cancelled: ${b.name}, ${when}`,
    html: `
      <div style="font-family:sans-serif;max-width:560px;margin:0 auto;color:${brand.navy}">
        <h2 style="border-bottom:2px solid ${brand.gold};padding-bottom:8px">${kind === "booked" ? "New online booking" : "Booking cancelled"}</h2>
        <table style="width:100%;border-collapse:collapse">
          ${rows.map(([k, v]) => `<tr><td style="padding:6px 0;font-weight:bold;width:140px;vertical-align:top">${k}</td><td style="padding:6px 0">${esc(v).replace(/\n/g, "<br>")}</td></tr>`).join("")}
        </table>
        <p style="color:#666;font-size:13px;margin-top:20px">${kind === "booked" ? "It's on your admin calendar and in Leads." : "The slot is open again and the consultation was removed from your calendar."}</p>
      </div>`,
    text: rows.map(([k, v]) => `${k}: ${v}`).join("\n"),
  });
}
