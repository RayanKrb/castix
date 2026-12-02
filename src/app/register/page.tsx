import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Créer un compte" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ invite?: string; error?: string }> }) {
  if (await getUser()) redirect("/calendar");
  const { invite, error } = await searchParams;
  const firstRun = (await db.user.count()) === 0;
  if (!firstRun) {
    const valid = invite && (await db.invite.findFirst({ where: { token: invite, expiresAt: { gt: new Date() } } }));
    if (!valid) redirect("/login");
  }
  return <AuthForm mode="register" invite={invite} firstRun={firstRun} initialError={error} />;
}
