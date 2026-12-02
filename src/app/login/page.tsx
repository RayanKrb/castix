import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata = { title: "Connexion" };

export default async function LoginPage() {
  if (await getUser()) redirect("/calendar");
  // Aucun compte encore : on commence par créer celui du propriétaire.
  if ((await db.user.count()) === 0) redirect("/register");
  return <AuthForm mode="login" />;
}
