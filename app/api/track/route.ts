import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { pageViews } from "@/db/schema";

const BOT_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|linkedinbot|twitterbot|whatsapp|slack|telegram|discord|python|curl|wget|axios|java|go-http/i;

function extractDomain(url: string): string | null {
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const path = typeof body.path === "string" ? body.path.slice(0, 500) : null;
    if (!path) return NextResponse.json({ ok: false }, { status: 400 });

    const ua = req.headers.get("user-agent") ?? "";
    if (BOT_PATTERN.test(ua)) return NextResponse.json({ ok: true });

    // Skip admin / API / internal paths
    if (path.startsWith("/admin") || path.startsWith("/api") || path.startsWith("/_next")) {
      return NextResponse.json({ ok: true });
    }

    const referrer =
      typeof body.referrer === "string" && body.referrer
        ? body.referrer.slice(0, 1000)
        : null;

    const referrerDomain = referrer ? extractDomain(referrer) : null;

    await db.insert(pageViews).values({
      path,
      referrer,
      referrerDomain,
      userAgent: ua || null,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
