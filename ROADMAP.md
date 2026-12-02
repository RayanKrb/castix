# Feuille de route : parité avec Postiz, en mieux

Analyse faite sur le dépôt public et la documentation de Postiz (décembre 2026).
Castix reprend les idées, pas le code.

Légende : ✅ fait · 🟡 partiel · ⬜ à faire

## Canaux

| Fonction Postiz | Castix | Notes |
| --- | --- | --- |
| Connexion des réseaux (OAuth ou identifiants) | 🟡 | 10 réseaux : YouTube, TikTok, Instagram, Facebook, X, LinkedIn, Bluesky, Mastodon, Discord, Telegram. Postiz en compte une trentaine. |
| Clés d'application saisies dans l'interface | ✅ | Mieux que Postiz, qui passe par des variables d'environnement. |
| Désactiver un canal sans le supprimer | ✅ | Canaux → Gérer. |
| Créneaux horaires par canal (time slots) | ✅ | Alimentent la vue Jour. Manque le « prochain créneau libre ». |
| Groupes de canaux par client (customers) | ✅ | Filtre du calendrier et sélection en un clic dans l'éditeur. |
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
| Groupes de hashtags | ✅ | Propre à Castix : séries de hashtags enregistrées, insérées en un clic. |
| Options par réseau (titre, visibilité…) | 🟡 | YouTube et TikTok. |
| Fils et commentaires (post en plusieurs parties) | 🟡 | Texte seulement, sur 7 réseaux. Manquent les délais entre parties et les médias par partie. |
| Tags colorés | ✅ | Création dans l'éditeur, filtre dans Publications. |
| Liens courts avec statistiques de clics | ⬜ | |
| Génération par IA (texte, images, vidéos) | ⬜ | Demande une clé d'API. |
| Médias tiers (banques d'images, etc.) | ⬜ | |

## Calendrier et publications

| Fonction Postiz | Castix | Notes |
| --- | --- | --- |
| Vues semaine et mois, glisser-déposer | ✅ | |
| Vue Jour | ✅ | Une ligne par créneau. |
| Brouillon, programmation, publication immédiate | ✅ | |
| Reprise des échecs canal par canal | ✅ | |
| Posts récurrents | ✅ | Tous les 1, 2, 7, 14 ou 30 jours. |
| Déplacer un post déjà publié (republier ou non) | ⬜ | |
| Lien d'aperçu public et commentaires d'approbation | ✅ | Page /p/<jeton>, sans compte. |
| Statistiques par post | 🟡 | Likes, partages, commentaires et vues sur Bluesky, Mastodon et YouTube. |

## Automatisation

| Fonction Postiz | Castix | Notes |
| --- | --- | --- |
| Plugs (republier ou commenter au-delà d'un seuil de likes) | 🟡 | Bluesky et Mastodon, réglés dans Canaux → Gérer. |
| Publication automatique depuis un flux RSS | ✅ | Chaque article devient un brouillon au prochain créneau. |
| Webhooks | ✅ | Appelés à chaque publication. |
| API publique | ✅ | Canaux, posts, envoi de médias, protégée par clé. |
| Agent IA, serveur MCP, CLI | ⬜ | |
| Découpage vidéo par IA (clipping) | ⬜ | |

## Organisation

| Fonction Postiz | Castix | Notes |
| --- | --- | --- |
| Comptes, connexion | ✅ | Page de connexion, sessions, premier compte propriétaire. Une seule organisation pour l'instant. |
| Équipe, rôles, invitations | ✅ | Propriétaire, administrateur, membre, lecteur ; invitation par lien. |
| Notifications par e-mail | ⬜ | |
| Analytics par canal | 🟡 | Page Statistiques : rythme, taux de réussite, engagement par canal. Pas d'abonnés ni de portée. |

## Ordre proposé

1. IA (texte, images), agent et MCP.
2. Réseaux restants (Threads, Pinterest, Reddit, etc.).
3. Engagement sur les autres réseaux (X, LinkedIn, Facebook, Instagram, TikTok).
4. Finitions : plusieurs organisations, e-mails, délais et médias dans les fils, liens courts.
