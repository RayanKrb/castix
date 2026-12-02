import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { appOrigin, getClient } from "@/lib/apps";
import { deny } from "@/lib/auth";
import { getProvider } from "@/lib/providers";

const OAUTH_COOKIE = "castix_oauth";

export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await ctx.params;
  const origin = appOrigin(req);
  const back = (error: string) => NextResponse.redirect(`${origin}/channels?error=${encodeURIComponent(error)}`);

  const denied = await deny("ADMIN");
  if (denied) return back(denied.error);

  let oauth;
  try {
    oauth = getProvider(id).oauth;
  } catch {}
  if (!oauth) return back("Ce réseau ne se connecte pas de cette façon.");

  const client = await getClient(id);
  if (!client) return back("Renseigne d'abord les clés de l'application pour ce réseau.");

  const state = randomBytes(24).toString("base64url");
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");

  const res = NextResponse.redirect(
    oauth.authUrl({ clientId: client.clientId, redirectUri: `${origin}/api/oauth/${id}/callback`, state, challenge }),
  );
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ provider: id, state, verifier }), {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/api/oauth",
    maxAge: 600,
  });
  return res;
}
