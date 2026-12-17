import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { leads, type LeadInquiryType } from "@/db/schema";
import { sendLeadEmail } from "@/lib/email/sendLeadEmail";
import { sendAutoReplyEmail } from "@/lib/email/sendAutoReplyEmail";
import { requireApiUser } from "@/lib/authz";
import { isLeadSource } from "@/lib/leadSources";
import { isReferralOption } from "@/lib/referralOptions";

const INQUIRY_TYPES: readonly LeadInquiryType[] = ["PARENT", "SCHOOL"];


export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { name, email, phone, referralSource, message, inquiryType, leadSource } = body;

    if (!name?.trim() || !email?.trim() || !referralSource?.trim()) {
      return NextResponse.json(
        { error: "Name, email, and referral source are required." },
        { status: 400 }
      );
    }

    if (!isReferralOption(referralSource)) {
      return NextResponse.json(
        { error: "Invalid referral source." },
        { status: 400 }
      );
    }

    if (!INQUIRY_TYPES.includes(inquiryType)) {
      return NextResponse.json(
        { error: "Invalid inquiry type." },
        { status: 400 }
      );
    }

    const [lead] = await db
      .insert(leads)
      .values({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone?.trim() || null,
        referralSource,
        message: message?.trim() || null,
        inquiryType,
        // Attribution is best-effort: unknown values are dropped, never rejected.
        leadSource: isLeadSource(leadSource) ? leadSource : null,
      })
      .returning();

    await sendLeadEmail({
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      referralSource: lead.referralSource,
      message: lead.message,
      inquiryType: lead.inquiryType,
    });

    await sendAutoReplyEmail({
      name: lead.name,
      email: lead.email,
      inquiryType: lead.inquiryType,
    });

    return NextResponse.json({ success: true, id: lead.id });
  } catch (err) {
    console.error("[leads] POST error:", err);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}

export async function GET() {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const allLeads = await db
    .select()
    .from(leads)
    .orderBy(leads.createdAt);

  return NextResponse.json(allLeads);
}
