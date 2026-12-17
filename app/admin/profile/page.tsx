import { db } from "@/db";
import { users } from "@/db/schema";
import { eq } from "drizzle-orm";
import TopNav from "../parts/TopNav";
import ProfileForm from "./ProfileForm";
import { requirePageUser } from "@/lib/authz";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const sessionUser = await requirePageUser();

  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, Number(sessionUser.id)));

  return (
    <div className="min-h-screen p-6" style={{ background: "var(--brand-cream)" }}>
      <TopNav />

      <div className="mx-auto max-w-xl">
        <div className="mb-6">
          <h1 className="text-2xl font-black" style={{ color: "var(--brand-navy)" }}>
            My profile
          </h1>
          <p className="mt-1 text-sm font-medium" style={{ color: "var(--muted)" }}>
            Update your account details.
          </p>
        </div>

        <ProfileForm user={user} />
      </div>
    </div>
  );
}
