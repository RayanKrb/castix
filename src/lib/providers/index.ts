import { bluesky } from "./bluesky";
import { discord } from "./discord";
import { mastodon } from "./mastodon";
import { telegram } from "./telegram";
import type { Provider } from "./types";

const registry: Record<string, Provider> = { bluesky, mastodon, discord, telegram };

export function getProvider(id: string): Provider {
  const p = registry[id];
  if (!p) throw new Error(`Réseau inconnu : ${id}`);
  return p;
}
