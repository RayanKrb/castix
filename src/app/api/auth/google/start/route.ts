import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { appOrigin } from "@/lib/apps";
import { GOOGLE_COOKIE, googleClient } from "@/lib/google-login";

/** Envoie vers l'écran de consentement Google. `invite` est conservé pour une inscription sur invitation. */
export async function GET(req: Request) {
  const origin = appOrigin(req);
  const invite = new URL(req.url).searchParams.get("invite") ?? "";
  const client = await googleClient();
  if (!client) {
    const message = "La connexion Google n'est pas encore configurée : ajoute GOOGLE_CLIENT_ID et GOOGLE_CLIENT_SECRET dans le fichier .env.";
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`);
  }

  const state = randomBytes(24).toString("base64url");
  const res = NextResponse.redirect(
    "https://accounts.google.com/o/oauth2/v2/auth?" +
      new URLSearchParams({
        client_id: client.clientId,
        redirect_uri: `${origin}/api/auth/google/callback`,
        response_type: "code",
        scope: "openid email profile",
        prompt: "select_account",
        state,
      }),
  );
  res.cookies.set(GOOGLE_COOKIE, JSON.stringify({ state, invite }), {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/api/auth",
    maxAge: 600,
  });
  return res;
}
