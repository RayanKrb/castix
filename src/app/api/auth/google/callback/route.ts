import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appOrigin } from "@/lib/apps";
import { startSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { GOOGLE_COOKIE, googleClient } from "@/lib/google-login";
import { ProviderError, bearer, http, readJson, tokenPost } from "@/lib/providers/types";

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Retour de Google : connecte le compte existant, ou en crée un (premier compte, ou sur invitation). */
export async function GET(req: Request) {
  const origin = appOrigin(req);
  const params = new URL(req.url).searchParams;
  const jar = await cookies();
  const fail = (message: string) => NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`);

  let saved: { state?: string; invite?: string } = {};
  try {
    saved = JSON.parse(jar.get(GOOGLE_COOKIE)?.value ?? "{}");
  } catch {}
  jar.delete({ name: GOOGLE_COOKIE, path: "/api/auth" });

  if (params.get("error")) return fail("Connexion avec Google annulée.");
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state || !saved.state || !same(state, saved.state)) {
    return fail("La demande de connexion a expiré. Réessaie.");
  }

  try {
    const client = await googleClient();
    if (!client) return fail("La connexion Google n'est pas configurée.");
    const token = await tokenPost("https://oauth2.googleapis.com/token", {
      code,
      client_id: client.clientId,
      client_secret: client.clientSecret,
      redirect_uri: `${origin}/api/auth/google/callback`,
      grant_type: "authorization_code",
    });
    const res = await http("https://openidconnect.googleapis.com/v1/userinfo", { headers: bearer(token.access_token) });
    const profile = await readJson(res);
    if (!res.ok || !profile.email) return fail("Google n'a pas transmis ton adresse e-mail.");
    if (profile.email_verified === false) return fail("Ton adresse Google n'est pas vérifiée.");
    const email = String(profile.email).toLowerCase();

    let user = await db.user.findUnique({ where: { email } });
    if (!user) {
      const first = (await db.user.count()) === 0;
      const invite = first
        ? null
        : await db.invite.findFirst({ where: { token: saved.invite || "-", expiresAt: { gt: new Date() } } });
      if (!first && !invite) return fail("Aucun compte Castix pour cette adresse. Demande un lien d'invitation à un administrateur.");
      user = await db.user.create({
        data: { email, name: String(profile.name || email.split("@")[0]).slice(0, 60), role: first ? "OWNER" : invite!.role },
      });
      if (invite) await db.invite.delete({ where: { id: invite.id } });
    }
    await startSession(user.id);
    return NextResponse.redirect(`${origin}/calendar`);
  } catch (e) {
    if (e instanceof ProviderError) return fail(e.message);
    console.error("[castix] connexion Google", e);
    return fail("La connexion avec Google a échoué.");
  }
}
