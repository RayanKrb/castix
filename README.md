# Castix

Écris une fois, diffuse partout : un planificateur de publications pour tes réseaux sociaux.

## Démarrer

```bash
npm install
cp .env.example .env      # puis renseigner CASTIX_SECRET
npx prisma db push
npm run dev               # http://localhost:4100
```

Sous Windows, double-clique sur `Castix.cmd` : il démarre le serveur si besoin et ouvre l'app dans le navigateur.

## Ce qui marche

- **Canaux par autorisation (OAuth)** : YouTube, TikTok, Instagram, Facebook (pages), X, LinkedIn. Chaque réseau demande les clés de ta propre application développeur, à saisir dans Canaux.
- **Canaux par identifiants** : Bluesky, Mastodon, Discord (webhook), Telegram (bot).
- **Éditeur** : multi-canaux, compteur de caractères par réseau, aperçu, 4 images ou 1 vidéo, titre et visibilité pour YouTube et TikTok.
- **Texte par canal** : un texte global, ou une version propre à un réseau.
- **Fils** : un post en plusieurs parties (réponses ou commentaires selon le réseau).
- **Tags et posts récurrents** : étiquettes de couleur, et répétition automatique d'un post.
- **Médiathèque** : tes images et vidéos réutilisables, accessibles depuis l'éditeur.
- **Signatures et sets** : blocs de fin de post et sélections de canaux enregistrées (Réglages).
- **Calendrier** : vues jour, semaine et mois, glisser-déposer, filtre par client.
- **Canaux** : créneaux horaires, regroupement par client, désactivation.
- **Validation** : lien d'aperçu public d'un post, avec commentaires, sans compte.
- **Statistiques** : rythme de publication, taux de réussite, engagement relevé sur Bluesky, Mastodon et YouTube.
- **Automatisations** : plugs (republier ou commenter au-delà d'un seuil de likes) et flux RSS transformés en brouillons.
- **API publique et webhooks** : clé d'API et adresses à prévenir, dans Réglages.
- **Publication** : brouillon, programmation, envoi immédiat, reprise des échecs canal par canal.
- **Connexion avec Google** : facultative, avec `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` (ou les clés déjà saisies pour YouTube).
- **Comptes et équipe** : connexion, quatre rôles, invitations par lien. Le premier compte créé devient propriétaire.
- **Thèmes** : six thèmes (Nuit, Minuit, Forêt, Aurore, Clair, Sable).
- Identifiants et clés chiffrés en AES-256-GCM.

Instagram et TikTok exigent que Castix soit joignable en https : renseigner `APP_URL`.

La liste complète de ce qui reste à faire pour égaler Postiz est dans [ROADMAP.md](ROADMAP.md).

## Architecture

| Dossier | Rôle |
| --- | --- |
| `src/lib/providers/` | Un fichier par réseau (`connect` + `publish`). `meta.ts` décrit les réseaux côté interface. |
| `src/lib/scheduler.ts` | Boucle qui publie les posts arrivés à échéance (démarrée par `src/instrumentation.ts`). |
| `src/lib/actions.ts` | Actions serveur : canaux et posts. |
| `src/components/` | Interface : calendrier, éditeur, publications, canaux. |
| `prisma/schema.prisma` | Modèle de données (SQLite en local). |

Ajouter un réseau : créer `src/lib/providers/<nom>.ts`, l'enregistrer dans `index.ts` et le décrire dans `meta.ts`.
