"use server";

import { revalidatePath } from "next/cache";
import { requirePageUser } from "@/lib/authz";
import { cancelBooking, saveBookingSettings, type BookingSettings } from "@/lib/booking";
import { db } from "@/db";
import { consultationBookings } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function saveBookingSettingsAction(input: BookingSettings) {
  await requirePageUser();
  const saved = await saveBookingSettings(input);
  revalidatePath("/admin/settings/booking");
  return saved;
}

export async function cancelBookingAction(id: number) {
  await requirePageUser();
  const [row] = await db.select().from(consultationBookings).where(eq(consultationBookings.id, id)).limit(1);
  if (row) await cancelBooking(row);
  revalidatePath("/admin/settings/booking");
}
