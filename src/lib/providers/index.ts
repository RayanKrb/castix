import { bluesky } from "./bluesky";
import { discord } from "./discord";
import { linkedin } from "./linkedin";
import { mastodon } from "./mastodon";
import { facebook, instagram } from "./meta-graph";
import { telegram } from "./telegram";
import { tiktok } from "./tiktok";
import type { Provider } from "./types";
import { x } from "./x";
import { youtube } from "./youtube";

const registry: Record<string, Provider> = {
  youtube,
  tiktok,
  instagram,
  facebook,
  x,
  linkedin,
  bluesky,
  mastodon,
  discord,
  telegram,
};

export function getProvider(id: string): Provider {
  const p = registry[id];
  if (!p) throw new Error(`Réseau inconnu : ${id}`);
  return p;
}
