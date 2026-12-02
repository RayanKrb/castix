import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { appOrigin, getClient } from "@/lib/apps";
import { deny } from "@/lib/auth";
import { upsertChannel } from "@/lib/channels";
import { getProvider } from "@/lib/providers";
import { providerMeta } from "@/lib/providers/meta";
import { ProviderError } from "@/lib/providers/types";

const COOKIE = "castix_oauth";

function same(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(req: Request, ctx: { params: Promise<{ provider: string }> }) {
  const { provider: id } = await ctx.params;
  const origin = appOrigin(req);
  const params = new URL(req.url).searchParams;
  const jar = await cookies();

  const done = (query: string) => {
    const res = NextResponse.redirect(`${origin}/channels?${query}`);
    res.cookies.set(COOKIE, "", { path: "/api/oauth", maxAge: 0 });
    return res;
  };
  const fail = (message: string) => done(`error=${encodeURIComponent(message)}`);

  let saved: { provider?: string; state?: string; verifier?: string } = {};
  try {
    saved = JSON.parse(jar.get(COOKIE)?.value ?? "{}");
  } catch {}

  const name = providerMeta(id).name;
  const denied = await deny("ADMIN");
  if (denied) return fail(denied.error);
  if (params.get("error")) return fail(`Connexion à ${name} annulée.`);
  const code = params.get("code");
  const state = params.get("state");
  if (!code || !state || !saved.state || !saved.verifier || saved.provider !== id || !same(state, saved.state)) {
    return fail("La demande de connexion a expiré. Recommence depuis Castix.");
  }

  try {
    const oauth = getProvider(id).oauth;
    const client = await getClient(id);
    if (!oauth || !client) return fail("Les clés de l'application sont introuvables.");
    const accounts = await oauth.exchange({
      code,
      redirectUri: `${origin}/api/oauth/${id}/callback`,
      verifier: saved.verifier,
      client,
    });
    for (const account of accounts) await upsertChannel(id, account);
    const label = accounts.length > 1 ? `${accounts.length} comptes ${name} connectés.` : `${accounts[0].name} est connecté.`;
    return done(`connected=${encodeURIComponent(label)}`);
  } catch (e) {
    if (e instanceof ProviderError) return fail(e.message);
    console.error(`[castix] oauth ${id}`, e);
    return fail(`La connexion à ${name} a échoué.`);
  }
}
