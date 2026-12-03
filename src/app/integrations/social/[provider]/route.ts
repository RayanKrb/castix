// Même traitement que /api/oauth/<réseau>/callback, à un chemin que des réseaux peuvent déjà connaître
// (voir OAUTH_CALLBACK_PATH). Évite de redéclarer une adresse de retour chez chacun.
export { GET } from "@/app/api/oauth/[provider]/callback/route";
