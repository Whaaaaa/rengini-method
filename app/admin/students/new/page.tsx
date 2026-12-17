import { requirePageUser } from "@/lib/authz";
import IntakeForm from "./IntakeForm";

export const dynamic = "force-dynamic";

export default async function NewStudentPage() {
  await requirePageUser();
  return <IntakeForm />;
}
