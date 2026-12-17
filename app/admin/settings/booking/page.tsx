import { requirePageUser } from "@/lib/authz";
import { BOOKING_TZ, formatWhen, getAvailability, getBookingSettings, upcomingBookings } from "@/lib/booking";
import TopNav from "../../parts/TopNav";
import BookingSettingsClient from "./BookingSettingsClient";

export const dynamic = "force-dynamic";

export default async function BookingSettingsPage() {
  await requirePageUser();
  const [settings, availability, bookings] = await Promise.all([
    getBookingSettings(),
    getAvailability().catch(() => null),
    upcomingBookings().catch(() => []),
  ]);

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <TopNav />
      <div className="mx-auto max-w-5xl">
        <div className="mb-6">
          <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>Online booking</h1>
          <p className="mt-1 text-sm font-medium" style={{ color: "var(--muted)" }}>
            When parents can book a call with you on the website. All times are Los Angeles time.
            {availability && ` This week: ${availability.thisWeekRemaining} of ${availability.weeklyCap} spots left · ${availability.days.reduce((n, d) => n + d.slots.length, 0)} open times in the next ${settings.horizonDays} days.`}
          </p>
        </div>
        <BookingSettingsClient
          initial={settings}
          bookings={bookings.map((b) => ({
            id: b.id,
            name: b.name,
            phone: b.phone,
            email: b.email,
            type: "Parent consultation",
            when: formatWhen(b.startsAt, BOOKING_TZ),
          }))}
        />
      </div>
    </div>
  );
}
