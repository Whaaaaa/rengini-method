import { NextResponse } from "next/server";
import { markReminderSent, upcomingBookings } from "@/lib/booking";
import { sendBookingReminder } from "@/lib/email/bookingEmails";
import { originFrom } from "@/lib/origin";

export const dynamic = "force-dynamic";

const HOUR_MS = 3_600_000;

/** Emails a reminder about a day before each booked call. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const now = Date.now();
  const due = (await upcomingBookings(new Date(now), new Date(now + 24 * HOUR_MS))).filter(
    // Skip people who booked in the last few hours: their confirmation is fresh.
    (b) => !b.reminderSentAt && b.startsAt.getTime() - b.createdAt.getTime() > 6 * HOUR_MS,
  );

  const origin = originFrom(req);
  let sent = 0;
  for (const b of due) {
    try {
      await sendBookingReminder(b, origin);
      await markReminderSent(b.id);
      sent++;
    } catch (err) {
      console.error(`[booking] reminder failed for booking ${b.id}`, err);
    }
  }
  return NextResponse.json({ due: due.length, sent });
}
