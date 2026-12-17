import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { and, eq, ne } from "drizzle-orm";
import bcrypt from "bcrypt";
import { requireApiUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request) {
  const auth = await requireApiUser();
  if (auth instanceof NextResponse) return auth;

  const body = await req.json();
  const { name, email, password } = body as {
    name?: string;
    email?: string;
    password?: string;
  };

  const patch: Record<string, unknown> = {};
  if (typeof name === "string") patch.name = name.trim() || null;

  if (typeof email === "string") {
    const normalized = email.trim().toLowerCase();
    if (!normalized || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      return NextResponse.json({ ok: false, error: "Invalid email address" }, { status: 400 });
    }
    const [existing] = await db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.email, normalized), ne(users.id, Number(auth.id))));
    if (existing) {
      return NextResponse.json(
        { ok: false, error: "That email is already in use by another account" },
        { status: 409 },
      );
    }
    patch.email = normalized;
  }

  if (typeof password === "string" && password.length > 0) {
    if (password.length < 8) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 8 characters" },
        { status: 400 },
      );
    }
    patch.passwordHash = await bcrypt.hash(password, 10);
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ ok: false, error: "No fields to update" }, { status: 400 });
  }

  const [updated] = await db
    .update(users)
    .set(patch)
    .where(eq(users.id, Number(auth.id)))
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
    });

  return NextResponse.json({ ok: true, user: updated });
}
