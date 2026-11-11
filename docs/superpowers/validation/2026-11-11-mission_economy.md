# Validation du système économique — 11 novembre 2026

## Références et périmètre

- Demande : `../../../../documents/my_request/request_model.md`.
- Équilibrage fourni : `../../../../documents/my_request/economical_system/economical_mission.md`.
- [Plan](../plans/2026-11-11-13h22-feature-mission_economy.md).
- Branche : `maxime_a/2026_11_11/13h22_feature_mission_economy`.
- Base : `8a9a9f014612defc75367b3ef8d0b199ffd21660`.
- Aucun achat, service de clinique, recrutement, nouveau sprite ou changement des règles tactiques.

## Couverture de la demande

| Exigence | Implémentation et preuve |
| --- | --- |
| 63 montants fournis, sept objectifs et trois difficultés | `src/economy.ts` centralise les valeurs. `src/economy.test.ts` vérifie les gains effectifs des 21 combinaisons avec des attentes littérales. |
| Gains cumulatifs conditionnés à la victoire | Objectif principal + secondaire réussi + nombre de bâtiments sauvés × bonus. Défaite, tentative interrompue et mission en cours : zéro gain, sans retrait de pièces. Tests unitaires et fixture économique. |
| Bâtiments destructibles alliés/neutres seulement | Maisons et forteresses survivantes, même endommagées. Ponts, bâtiments détruits, cible hostile d'assaut et cible des deux défenses exclus. Le modèle actuel ne possède pas d'autre affiliation de bâtiment ; aucune affiliation n'est déduite de l'unité présente sur la case. |
| Solde initial de zéro et persistance | `PlayerProgress`, clé unique `nano-tactic:player`, enregistrement versionné. Chargement sûr, validation des entiers positifs ou nuls, récupération à zéro des données invalides. Tests de rechargement et de stockage refusé. |
| Crédit unique, y compris après rechargement | Jeton de tentative consommé dans la même écriture que le nouveau solde. Tests des rendus répétés, rechargements, anciennes tentatives et anciennes instances. |
| Recommencer uniquement avant le résultat | Une nouvelle tentative remplace le jeton précédent sans gain. L'annulation pendant les animations est préservée ; après affichage du résultat, redémarrage et redimensionnement sont bloqués. Tests économiques, missions et retour de combat. |
| Nouvelles missions après succès ou échec | « Continuer » conserve la partie et les pièces. Le parcours monde génère trois nouvelles offres ; Test conserve le choix manuel d'une nouvelle mission. |
| Solde en haut à droite du monde, suivi d'une pièce | HUD plat, nombre puis SVG de pièce, libellé accessible et annonce du solde. Inspection visuelle sur ordinateur et dans un viewport de 320 × 480. |
| Gains possibles dans chaque vignette | Principal, bonus secondaire et bonus par bâtiment, lus dans la même configuration que les gains effectifs. Les 21 combinaisons sont vérifiées dans Chrome ; consulter une offre n'ajoute rien au solde. |
| Informations, commandes et accessibilité conservées | Objectifs, difficulté, choix de mission, clavier, survol, toucher, retour d'équipe et focus vérifiés par les fixtures existantes. Corps de fiche défilable si nécessaire ; bouton de choix toujours accessible sur petit écran. Plateau tactique isométrique inchangé. |
| Nouvelle partie efface toute progression, conserve les réglages | Réinitialisation commune de l'enregistrement joueur, incluant des champs futurs simulés. Tests des préférences audio, zoom et données étrangères conservés. Aucun `localStorage.clear()`. |
| Erreur de stockage non bloquante | Progression conservée en mémoire, avertissement accessible dans le monde et le résultat. Tests du refus d'accès et du quota d'écriture. |

## Vérifications automatisées

Commandes exécutées depuis `nano-tactic-game-board-front/`, avec pnpm 10.20.0 :

| Commande | Baseline | Branche finale |
| --- | --- | --- |
| `pnpm test` | 47 réussis, 0 échec, 1 ignoré | 49 réussis, 0 échec, 1 ignoré |
| `pnpm lint` | Réussi | Réussi |
| `pnpm build` | Réussi | Réussi |

Le contrôle ignoré est l'analyse optionnelle du signal audio décodé, déjà ignorée dans la baseline. Les nouveaux modules ont été ajoutés à la commande de tests existante. Les tests de calcul et de sauvegarde ont été écrits avant leur implémentation et exécutés en échec, puis en réussite.

## Vérifications Google Chrome

Serveur : `pnpm test:browser`, `http://127.0.0.1:5174/`.

Suite : `/tests/browser-checks.html?world` — **PASS, 10/10 scénarios**, mouvement normal.

| Fixture | Résultat observé |
| --- | --- |
| `economy.html` | 4 groupes : 21 combinaisons et mobile, redémarrage/victoire/défaite/continuation, reset/réglages, rechargement/stockage refusé |
| `world-map-viewport.html` | 3 groupes carte entière |
| `world-map-cards.html` | 42 fiches, objectifs et bordures de difficulté |
| `world-map-navigation.html` | 3 choix concurrents au chargement différé |
| `world-map.html` | 5 groupes de navigation et lancement |
| `menu-flow.html` | 8 contrôles du menu et des options |
| `objectives.html` | 20 contrôles des objectifs |
| `difficulty.html` | 48 contrôles des difficultés |
| `tactical-flow.html` | 7 contrôles du parcours tactique |
| `missions.html` | 10 contrôles de mission, dont annulation pendant une destruction et résultat différé |

Exécution séparée de `/tests/battle-feedback.html`, via son bouton de lancement : **PASS, 11 contrôles**. Prévisions silencieuses, synchronisation des sons, lecture audio native, redémarrage/quitter pendant une animation, résultat différé, focus, victoire/défaite et rendu mobile vérifiés.

Les anciens scénarios de brouillon des objectifs/difficultés rejouaient une mission terminée. Leur préparation a été adaptée à la nouvelle règle : état final intégralement conservé après annulation, replay bloqué, puis nouvelle mission active pour conserver toutes les assertions précises d'objectif, équipe, difficulté, redémarrage et redimensionnement.

Les copies virtuelles du module principal utilisées par les fixtures ont été rechargées en redémarrant le serveur après les modifications de `src/main.ts`, avant la dernière exécution.

## Inspection visuelle et captures

Captures issues de Google Chrome, avec le véritable écran du jeu :

- [Ordinateur : solde et gains d'assaut](../../screenshots/mission-economy-desktop.jpg).
- [Mobile 320 × 480 : solde et gains de mini-boss](../../screenshots/mission-economy-mobile.jpg).

Les trois gains et le bouton de choix restent lisibles. Le solde reste en haut à droite avec son icône. Les captures affichent un solde de test accumulé pendant les scénarios ; une nouvelle partie commence bien à zéro.

## Revue et limites

Revue indépendante du diff `8a9a9f0..cd916c5` : aucune anomalie significative dans le périmètre demandé. La correction suivante de l'annulation pendant le playback a été démontrée par le scénario existant auparavant en échec, puis par la suite Chrome complète en réussite.

Décision examinée : conserver `crypto.randomUUID()` pour les environnements documentés, localhost et hébergement HTTPS. Un hébergement HTTP non sécurisé hors localhost n'a pas été validé et demanderait une autre génération de jetons.

La sauvegarde concerne la progression économique, pas la restauration du plateau tactique en cours. Si le navigateur refuse le stockage, les pièces restent disponibles pour la page ouverte et l'avertissement indique la perte à sa fermeture. Les dépenses futures restent hors périmètre.
