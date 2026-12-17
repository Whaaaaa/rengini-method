import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { BOOKING_TZ, cancelBooking, findBookingByToken, formatWhen } from "@/lib/booking";
import { sendBookingCancelledToBooker, sendOwnerBookingNotice } from "@/lib/email/bookingEmails";
import PublicHeader from "../../_components/PublicHeader";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your booking | Rengini Method", robots: { index: false } };

async function cancelAction(formData: FormData) {
  "use server";
  const token = String(formData.get("token") ?? "");
  const booking = await findBookingByToken(token);
  if (!booking) return;
  if (await cancelBooking(booking)) {
    const h = await headers();
    const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
    await Promise.allSettled([
      sendBookingCancelledToBooker(booking, origin),
      sendOwnerBookingNotice(booking, "cancelled"),
    ]);
  }
  revalidatePath(`/book/${token}`);
}

export default async function BookingPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const booking = await findBookingByToken(token);
  const rebookHref = "/#contact";
  const past = booking ? booking.startsAt.getTime() < Date.now() : false;
  const gone = booking && (booking.canceledAt || !booking.consultationId);

  return (
    <div className="min-h-screen" style={{ background: "var(--brand-cream)" }}>
      <PublicHeader />
      <main className="mx-auto max-w-xl px-6 pb-20 pt-32">
        <div className="rounded-3xl bg-white p-8 shadow-lg" style={{ border: "1px solid var(--border)" }}>
          {!booking ? (
            <>
              <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>We couldn&apos;t find that booking</h1>
              <p className="mt-3 font-medium" style={{ color: "var(--muted)" }}>
                The link may be incomplete. Call or WhatsApp <a className="font-bold underline" href="tel:+13236275497">(323) 627-5497</a> and we&apos;ll sort it out.
              </p>
            </>
          ) : gone ? (
            <>
              <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>This call is cancelled</h1>
              <p className="mt-3 font-medium" style={{ color: "var(--muted)" }}>
                Your call on {formatWhen(booking.startsAt, booking.bookerTimeZone ?? BOOKING_TZ)} is no longer on the calendar.
              </p>
              <Link href={rebookHref} className="btn-primary mt-6 inline-flex">Choose a new time →</Link>
            </>
          ) : (
            <>
              <div className="text-xs font-black uppercase tracking-widest" style={{ color: "var(--brand-teal-dark)" }}>
                Free consultation
              </div>
              <h1 className="mt-2 text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
                {formatWhen(booking.startsAt, booking.bookerTimeZone ?? BOOKING_TZ)}
              </h1>
              <p className="mt-3 font-medium" style={{ color: "var(--muted)" }}>
                Malky will call {booking.name} at <strong>{booking.phone}</strong>.
              </p>
              {past ? (
                <p className="mt-6 font-semibold" style={{ color: "var(--muted)" }}>This call has already taken place.</p>
              ) : (
                <form action={cancelAction} className="mt-8 space-y-3">
                  <input type="hidden" name="token" value={token} />
                  <p className="text-sm font-semibold" style={{ color: "var(--muted)" }}>
                    Need a different time? Cancel this call, then pick a new one. Your spot will go to the next family.
                  </p>
                  <button type="submit" className="btn-navy">Cancel this call</button>
                </form>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
