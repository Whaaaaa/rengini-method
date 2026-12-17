import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import LoginForm from "./LoginForm";

function safeCallbackUrl(callbackUrl: string | undefined) {
  if (callbackUrl && callbackUrl.startsWith("/") && !callbackUrl.startsWith("//")) {
    return callbackUrl;
  }
  return "/admin";
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string }>;
}) {
  const session = await getServerSession(authOptions);
  const { callbackUrl } = await searchParams;
  if (session) redirect(safeCallbackUrl(callbackUrl));
  return <LoginForm callbackUrl={safeCallbackUrl(callbackUrl)} />;
}
