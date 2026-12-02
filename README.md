# Castix

Écris une fois, diffuse partout : un planificateur de publications pour tes réseaux sociaux.

## Démarrer

```bash
npm install
cp .env.example .env      # puis renseigner CASTIX_SECRET
npx prisma db push
npm run dev               # http://localhost:4100
```

## Ce qui marche

- **Canaux** : Bluesky, Mastodon, Discord (webhook), Telegram (bot). Identifiants chiffrés en AES-256-GCM.
- **Éditeur** : multi-canaux, compteur de caractères par réseau, aperçu, jusqu'à 4 images (glisser, coller ou choisir).
- **Calendrier** : vues semaine et mois, glisser-déposer pour déplacer un post.
- **Publication** : brouillon, programmation, envoi immédiat, reprise des échecs canal par canal.

## Architecture

| Dossier | Rôle |
| --- | --- |
| `src/lib/providers/` | Un fichier par réseau (`connect` + `publish`). `meta.ts` décrit les réseaux côté interface. |
| `src/lib/scheduler.ts` | Boucle qui publie les posts arrivés à échéance (démarrée par `src/instrumentation.ts`). |
| `src/lib/actions.ts` | Actions serveur : canaux et posts. |
| `src/components/` | Interface : calendrier, éditeur, publications, canaux. |
| `prisma/schema.prisma` | Modèle de données (SQLite en local). |

Ajouter un réseau : créer `src/lib/providers/<nom>.ts`, l'enregistrer dans `index.ts` et le décrire dans `meta.ts`.
