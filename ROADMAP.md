# Feuille de route : parité avec Postiz, en mieux

Analyse faite sur le dépôt public et la documentation de Postiz (décembre 2026).
Castix reprend les idées, pas le code.

Légende : ✅ fait · 🟡 partiel · ⬜ à faire

## Canaux

| Fonction Postiz | Castix | Notes |
| --- | --- | --- |
| Connexion des réseaux (OAuth ou identifiants) | 🟡 | 10 réseaux : YouTube, TikTok, Instagram, Facebook, X, LinkedIn, Bluesky, Mastodon, Discord, Telegram. Postiz en compte une trentaine. |
| Clés d'application saisies dans l'interface | ✅ | Mieux que Postiz, qui passe par des variables d'environnement. |
| Désactiver un canal sans le supprimer | ⬜ | |
| Créneaux horaires par canal (time slots) | ⬜ | Alimentent la vue Jour et le « prochain créneau libre ». |
| Groupes de canaux par client (customers) | ⬜ | Filtre du calendrier par client. |
| Lien d'invitation pour qu'un client connecte ses comptes | ⬜ | |

## Écriture d'un post

| Fonction Postiz | Castix | Notes |
| --- | --- | --- |
| Éditeur multi-canaux, aperçu, compteurs | ✅ | |
| Texte global ou propre à un canal | ✅ | Onglets au-dessus de l'éditeur. |
| Images et vidéo | ✅ | 4 images ou 1 vidéo. |
| Médiathèque | ✅ | Page dédiée et sélection depuis l'éditeur. |
| Signatures | ✅ | Insertion en un clic, signature par défaut. |
| Sets (sélections de canaux enregistrées) | ✅ | |
| Options par réseau (titre, visibilité…) | 🟡 | YouTube et TikTok. |
| Fils et commentaires (post en plusieurs parties, délais) | ⬜ | |
| Tags colorés | ⬜ | |
| Liens courts avec statistiques de clics | ⬜ | |
| Génération par IA (texte, images, vidéos) | ⬜ | Demande une clé d'API. |
| Médias tiers (banques d'images, etc.) | ⬜ | |

## Calendrier et publications

| Fonction Postiz | Castix | Notes |
| --- | --- | --- |
| Vues semaine et mois, glisser-déposer | ✅ | |
| Vue Jour | ⬜ | Dépend des créneaux horaires. |
| Brouillon, programmation, publication immédiate | ✅ | |
| Reprise des échecs canal par canal | ✅ | |
| Posts récurrents | ⬜ | |
| Déplacer un post déjà publié (republier ou non) | ⬜ | |
| Lien d'aperçu public et commentaires d'approbation | ⬜ | |
| Statistiques par post | ⬜ | |

## Automatisation

| Fonction Postiz | Castix | Notes |
| --- | --- | --- |
| Plugs (republier ou commenter au-delà d'un seuil de likes) | ⬜ | |
| Publication automatique depuis un flux RSS | ⬜ | |
| Webhooks | ⬜ | |
| API publique | ⬜ | |
| Agent IA, serveur MCP, CLI | ⬜ | |
| Découpage vidéo par IA (clipping) | ⬜ | |

## Organisation

| Fonction Postiz | Castix | Notes |
| --- | --- | --- |
| Comptes, connexion, organisations | ⬜ | Castix est mono-utilisateur en local pour l'instant. |
| Équipe, rôles, invitations | ⬜ | |
| Notifications par e-mail | ⬜ | |
| Analytics par canal | ⬜ | |

## Ordre proposé

1. Fils et commentaires, tags, posts récurrents.
2. Créneaux horaires, vue Jour, groupes clients.
3. Aperçu public et approbation, API publique, webhooks.
4. Comptes, équipes, rôles (avant toute mise en ligne).
5. Analytics, plugs, RSS.
6. IA (texte, images), agent et MCP.
7. Réseaux restants (Threads, Pinterest, Reddit, etc.).
