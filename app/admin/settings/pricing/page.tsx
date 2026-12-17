import { requirePageUser } from "@/lib/authz";
import PricingSettingsClient from "./PricingSettingsClient";

export const dynamic = "force-dynamic";

export default async function PricingSettingsPage() {
  await requirePageUser();
  return <PricingSettingsClient />;
}
