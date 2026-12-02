import type { NextConfig } from "next";

// Quand Castix est servi derrière une adresse publique (APP_URL), Next doit accepter cet hôte :
// pour les ressources de développement, et pour les actions serveur appelées depuis lui.
const publicHost = (() => {
  try {
    return process.env.APP_URL ? new URL(process.env.APP_URL).host : null;
  } catch {
    return null;
  }
})();

const config: NextConfig = {
  devIndicators: false,
  allowedDevOrigins: publicHost ? [publicHost.split(":")[0]] : [],
  experimental: {
    serverActions: { bodySizeLimit: "2mb", allowedOrigins: publicHost ? [publicHost] : [] },
  },
};

export default config;
