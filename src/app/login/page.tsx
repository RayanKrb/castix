import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getUser()) redirect("/calendar");
  // Aucun compte encore : on commence par créer celui du propriétaire.
  const { error } = await searchParams;
  if ((await db.user.count()) === 0) redirect(error ? `/register?error=${encodeURIComponent(error)}` : "/register");
  return <AuthForm mode="login" initialError={error} />;
}
