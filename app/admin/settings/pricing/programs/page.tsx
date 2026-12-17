import { requirePageUser } from "@/lib/authz";
import ProgramsSettingsClient from "./ProgramsSettingsClient";

export const dynamic = "force-dynamic";

export default async function ProgramsSettingsPage() {
  await requirePageUser();
  return <ProgramsSettingsClient />;
}
