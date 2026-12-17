import { NextResponse } from "next/server";
import { getAvailability } from "@/lib/booking";

export const dynamic = "force-dynamic";

/** Open consultation slots for the public booking calendar. */
export async function GET() {
  try {
    const availability = await getAvailability();
    return NextResponse.json(availability, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    console.error("[booking] slots error:", err);
    return NextResponse.json({ error: "Could not load times." }, { status: 500 });
  }
}
