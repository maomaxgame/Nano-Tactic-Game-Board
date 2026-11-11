# Validation des panneaux de mission — 11 novembre 2026

Plan : [visual_mission_panels](../plans/2026-11-11-16h15-feature-visual_mission_panels.md).

Base : `94a0fce9c8e0f7d721d6e48fa354a97b13592658`.

## Résultat fonctionnel

| Demande | Vérification |
| --- | --- |
| Gains de victoire visuels | Total mis en avant ; quatre lignes de détail ; nombre de bâtiments ; solde distinct. Cas contrôlé : 15 + 5 + 4 + 5 = 29 pièces, solde initial 100 puis 129. |
| Objectif secondaire | Icône, couleur, libellé et condition ; réussite, échec et état non accompli vérifiés. Bonus nul toujours visible en victoire. |
| Défaite simplifiée | Aucun bloc de gains ni détail de bonus ; cause, solde inchangé, statut secondaire, avertissement de sauvegarde et Continuer conservés. |
| Santé de l’équipe | Jauges existantes du HUD réutilisées ; 4/4, 5/5, 6/7 et 1/7 ; proportions, valeurs visibles et attributs accessibles vérifiés. |
| Objectif en combat | Titre, difficulté réelle, indication de durée et tour séparés. « Tour 103 » reste entier. Conditions, progression et renforts conservés. |
| Comportements existants | Sélection, limite de quatre, retour, lancement, bonus de groupe, sauvegarde, crédit unique, redémarrage, mode Test, sons et continuation couverts par les scénarios existants. |
| Petits écrans | Résultats et équipe : 320 × 480 et 640 × 360 ; HUD : 320 × 640 et 360 × 740. Pas de débordement horizontal ; défilement vertical et boutons accessibles. |

## Tests automatisés

Avant et après les modifications, depuis la racine du frontend :

- `pnpm test` : 49 réussis, 0 échec, 1 contrôle facultatif du signal audio ignoré, comme avant modification. Les modules contiennent plusieurs assertions métier ; le total Node compte leurs fichiers et les sous-tests des scripts.
- `pnpm lint` : réussi, aucun avertissement.
- `pnpm build` : réussi, vérification TypeScript et compilation Vite.
- `git diff --check` : réussi.

Le test de présentation de `missionHeading` a échoué avant ajout de la fonction, puis réussi. Les assertions existantes de `missionText` restent valides.

## Tests navigateur

Serveur : `pnpm test:browser`, Google Chrome. Les résultats affichés ont été lus après exécution ; aucun résultat n’est déduit du seul démarrage du serveur.

| Scénario | Résultat observé |
| --- | --- |
| `tests/panel-clarity.html` | 5 groupes réussis : santé, sélection, gains, états secondaires, défaite, mode Test, difficulté, tour et géométrie. |
| `tests/economy.html` | 4 groupes réussis, dont 21 combinaisons mission/difficulté et crédit unique. |
| `tests/campaign.html` | 8 groupes réussis : blessures, pertes, effectif, sélection, retour, lancement et stockage refusé. |
| `tests/hud-clarity.html` | 3 groupes réussis : lisibilité, disposition responsive, informations conservées et interactions tactiles. |
| `tests/missions.html` | 10 groupes réussis : objectifs, tours, renforts, états secondaires et fin de mission. |
| `tests/difficulty.html` | 48 contrôles réussis : sept types de mission, trois difficultés, HUD et affichages étroits. |
| `tests/battle-feedback.html` | 11 contrôles réussis après activation du bouton de lancement : sons réels, raisons de victoire/défaite, focus, attente des animations, Continuer et écran étroit. |

Vérifications manuelles supplémentaires dans Chrome : Espace sélectionne la carte focalisée ; Tab atteint « Commencer la mission » sur mobile ; Entrée sur « Continuer » retrouve la carte du monde avec le solde 129. Les valeurs des jauges sont aussi exposées dans l’arbre d’accessibilité.

## Revue et régression mobile

Revue indépendante de l’ensemble du changement : un problème de superposition préexistant affectait les nouveaux résultats sur petit écran. Le HUD pouvait couvrir « Continuer » avec son niveau 30, au-dessus du résultat au niveau 26.

Une assertion de hit-testing a reproduit l’échec de `#new-match` à 320 × 480 avant correction. Le résultat est maintenant au niveau 45, au-dessus du HUD et des aperçus. Les cinq groupes ciblés passent après correction. Aucun autre problème ni point écarté par la revue.

## Captures inspectées

Captures Chrome avec données de test reproductibles via `tests/panel-clarity.html?view=team|result|defeat|hud&width=…&height=…`. Les aperçus HUD déploient réellement une unité et attendent la phase de combat.

| Panneau | Desktop | Mobile |
| --- | --- | --- |
| Victoire | [1200 × 820](../../screenshots/visual-panels-victory-desktop.jpg) | [320 × 480, haut](../../screenshots/visual-panels-victory-mobile.jpg), [après défilement](../../screenshots/visual-panels-victory-mobile-controls.jpg) |
| Défaite | [1200 × 820](../../screenshots/visual-panels-defeat-desktop.jpg) | [320 × 480](../../screenshots/visual-panels-defeat-mobile.jpg) |
| Équipe | [1200 × 820](../../screenshots/visual-panels-team-desktop.jpg) | [320 × 480, haut](../../screenshots/visual-panels-team-mobile.jpg), [accès clavier au lancement](../../screenshots/visual-panels-team-mobile-controls.jpg) |
| Objectif en combat | [1200 × 740](../../screenshots/visual-panels-hud-desktop.jpg) | [320 × 640](../../screenshots/visual-panels-hud-mobile.jpg) |

Les dimensions sont celles du viewport du jeu dans la fixture ; les captures incluent la fenêtre Chrome. Les panneaux longs défilent verticalement à 320 × 480.

## Limites

Aucune dépendance, animation ou règle de jeu ajoutée. Le contrôle facultatif du signal audio n’a pas été activé ; les MP3 et leur lecture réelle restent couverts par les autres tests. Attributs d’accessibilité et clavier vérifiés ; aucune session manuelle VoiceOver effectuée.

## Vérification après intégration locale

Le squash local sur `main` a été vérifié avec `pnpm test` (49 réussis, 0 échec, 1 contrôle audio facultatif ignoré), `pnpm lint` et `pnpm build`. Un serveur neuf lancé depuis `main` a exécuté à nouveau les scénarios Chrome panneaux (5 groupes), économie (4) et campagne (8), tous réussis. Le code source, les tests et les captures sont identiques à ceux de la branche validée ; seule la clôture documentaire complète le commit. La branche de travail est conservée, sans opération distante.

## Ordre des gains validé après aperçu

La disposition approuvée en conversation est intégrée : « Total gagné », détail, objectif secondaire, puis solde. Les blocs gardent des emplacements fixes ; seuls les gains sont reconstruits à chaque résultat. Les captures de victoire desktop/mobile ci-dessus ont été remplacées par celles du jeu modifié.

Le contrôle de l’ordre de lecture a échoué avant correction, puis réussi. Ordre DOM et géométrie validés à 1200 × 820, 320 × 480 et 640 × 360. Chrome : 5 groupes panneaux et 4 groupes économie réussis, incluant défaite sans gains, mode Test, états secondaires, crédit unique et Continuer. `pnpm test` : 49 réussis, aucun échec, 1 contrôle audio facultatif ignoré ; lint et build réussis. Revue indépendante : aucun problème relevé.

Après ce second squash local, vérification sur `main` : 49 tests réussis, aucun échec, 1 contrôle audio facultatif ignoré ; lint/build réussis. Serveur Chrome neuf : panneaux (5 groupes) et économie (4 groupes) réussis.
