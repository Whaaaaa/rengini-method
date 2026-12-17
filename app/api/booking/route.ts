import { NextResponse } from "next/server";
import {
  BOOKING_INQUIRY_TYPES,
  BookingError,
  createBooking,
  formatWhen,
  type BookingInquiryType,
} from "@/lib/booking";
import { isReferralOption } from "@/lib/referralOptions";
import { isLeadSource } from "@/lib/leadSources";
import { sendBookingConfirmation, sendOwnerBookingNotice } from "@/lib/email/bookingEmails";
import { originFrom } from "@/lib/origin";

export const dynamic = "force-dynamic";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Books a consultation slot from the public booking calendar. */
export async function POST(req: Request) {
  try {
    const body = await req.json();

    // Bots fill in every field, including this hidden one.
    if (str(body.website, 200)) return NextResponse.json({ ok: true });

    const inquiryType = body.inquiryType as BookingInquiryType;
    const name = str(body.name, 200);
    const email = str(body.email, 200).toLowerCase();
    const phone = str(body.phone, 50);
    const referralSource = str(body.referralSource, 200);
    const details = str(body.details, 2000);

    if (!BOOKING_INQUIRY_TYPES.includes(inquiryType)) {
      return NextResponse.json({ error: "Invalid booking type." }, { status: 400 });
    }
    if (!name || !phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter your name, email and phone number." }, { status: 400 });
    }
    if (!isReferralOption(referralSource)) {
      return NextResponse.json({ error: "Please tell us how you heard about us." }, { status: 400 });
    }

    const booking = await createBooking({
      inquiryType,
      startsAt: str(body.startsAt, 40),
      name,
      email,
      phone,
      referralSource,
      details,
      timeZone: str(body.timeZone, 64),
      leadSource: isLeadSource(body.leadSource) ? body.leadSource : null,
    });

    // The booking is saved; email trouble must not turn it into an error.
    const origin = originFrom(req);
    await Promise.allSettled([
      sendBookingConfirmation(booking, origin),
      sendOwnerBookingNotice(booking, "booked", { referralSource, details }),
    ]).then((results) =>
      results.forEach((r) => r.status === "rejected" && console.error("[booking] email failed:", r.reason)),
    );

    return NextResponse.json({
      ok: true,
      startsAt: booking.startsAt.toISOString(),
      when: formatWhen(booking.startsAt, booking.bookerTimeZone ?? undefined),
    });
  } catch (err) {
    if (err instanceof BookingError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[booking] POST error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again or call (323) 627-5497." }, { status: 500 });
  }
}
