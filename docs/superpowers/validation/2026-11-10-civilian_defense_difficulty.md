# Validation — Difficultés de protection des civils

## Périmètre

Plan : [civilian_defense_difficulty](../plans/2026-11-10-18h06-feature-civilian_defense_difficulty.md).

Seul `defend-civilians-timed` reçoit trois difficultés : 3/2/1 civils alliés de 5 PV, 15/20/25 tours complets, 3–4/4–5/5–7 ennemis initiaux et vagues de 1–3/2–4/3–5 aux tours spécifiés. La défense civile sans limite conserve ses civils aléatoires, son absence de renforts et son absence d’échéance.

Le sélecteur existant conserve son cycle, ses couleurs, son focus et sa navigation au clavier. Facile par défaut ; sélection en préparation séparée de la difficulté de la partie active. Aucun artwork, CSS, contrôle, réglage ou dépendance ajouté.

## Vérifications automatisées

- Environnement : Node v26.0.0, pnpm 10.20.0.
- Baseline : `pnpm test` — 313 contrôles de comportement, aucun échec ; `pnpm lint` et `pnpm build` réussis.
- TDD moteur : sept contrôles de difficulté et un contrôle de décompte échouent sur le code initial. Après modification, les suites ciblées passent ; la suite complète atteint 320 contrôles, 45 tests Node réussis, 0 échec, 1 contrôle audio optionnel ignoré.
- Couverture : bornes inclusives et tirages intermédiaires, PV et classes ordinaires, paramètres stables, carte source inchangée, 36 cartes générées, calendrier entier des trois niveaux, annonces T−1, tailles indépendantes, positions/types stables, absence de doublons, dernier tour complet, résultat textuel dynamique, survie et déplacement sans soldats, pertes partielles, priorité de défaite, poison fatal pendant la dernière phase ennemie, victoire anticipée avec vagues prévues/annoncées, blocage à 2 PV, capacité réduite et arrêt des arrivées après la mort du dernier civil.
- TDD interface : après les 13 anciens contrôles, Chrome signale `FAIL: défense civile sélectionnée au clavier en Facile par défaut`. Après extension du sélecteur, les 20 contrôles passent.
- Suite complète après intégration du sélecteur : `pnpm test` — 320 contrôles de comportement, 45 tests Node réussis, 0 échec, 1 contrôle audio optionnel ignoré.
- `pnpm lint`, `pnpm build` et `git diff --check` réussis sur l’implémentation.

Le contrôle audio ignoré est le test de signal décodé, activé séparément par `SFX_SIGNAL_TEST=1`. Les sons du jeu ne changent pas.

## Correspondance avec les critères du prompt

| Critère | Preuve |
| --- | --- |
| 1. Paramètres exacts et bornes incluses | `src/difficulty.test.ts` : créations aux tirages 0, 0,5 et 0,99999, vagues aux deux bornes, 36 cartes générées |
| 2. Civils contrôlables, pertes partielles, aucun soldat | Test moteur de déplacement du survivant ; déplacement réel dans `tests/difficulty.html` |
| 3. Mort du dernier civil prioritaire | Tests de résultat simultané, poison pendant la dernière phase ennemie et blocage fatal |
| 4. Élimination anticipée et annulation des vagues | Tests avant annonce et avec annonce pour les trois niveaux ; résultat figé et aucun renfort restant |
| 5. Fin exacte des 15/20/25 tours complets | Chaque calendrier parcouru en entier ; fin de phase joueur insuffisante ; texte de victoire dynamique |
| 6. Annonces, arrivées et arrêt terminal | Tests de chaque date, types/positions conservés, aucune arrivée dupliquée ; dates civiles visibles dans `tests/objectives.html` |
| 7. Sélecteur et HUD ordinateur/mobile | 20 contrôles de difficulté ; clavier natif Entrée/Espace ; annulation, redémarrage, redimensionnement et 360 px |
| 8. Autres objectifs préservés | Suite complète, 19 contrôles d’objectifs, 5 de lisibilité, 8 du menu et 10 des missions |

Les tests préexistants de combat, déploiement, objectifs secondaires, sons, animations et interactions restent dans `pnpm test`. Les assertions de la variante civile sans limite sont conservées ; seules les attentes devenues obsolètes de la variante à durée limitée sont adaptées.

## Google Chrome

Serveur lancé avec `pnpm test:browser` sur `127.0.0.1:5174`. Scénarios réellement ouverts dans Google Chrome ; résultats lus dans leur interface.

| Scénario | Résultat |
| --- | --- |
| `/tests/difficulty.html` | 20 contrôles réussis |
| `/tests/objectives.html` | 19 contrôles réussis, mouvement normal |
| `/tests/objective-visibility.html` | 5 contrôles réussis, mouvement normal |
| `/tests/menu-flow.html` | 8 contrôles réussis |
| `/tests/missions.html` | 10 contrôles réussis |

Les nouveaux contrôles couvrent le sélecteur civil au clavier, le cycle complet et les bordures, les descriptions exactes, chaque difficulté lancée avec son effectif, le HUD réel, le décompte initial vers le tour 4, l’annulation d’un brouillon, le redémarrage, le redimensionnement, le déplacement réel du dernier civil sans soldats et les vues à 360 px. Les scénarios existants confirment les autres missions, objectifs secondaires, réglages audio, étapes du menu, marqueurs, jauges, survols et animations. Carte isométrique et HUD plat vérifiés.

Inspection manuelle supplémentaire sur l’application réelle : sélection civile, activation avec Entrée puis Espace jusqu’à Difficile, choix de quatre classes et lancement sur une carte générée. HUD : Difficile, 1/1 civil, 25 tours et prochaine vague dans 3 tours ; civil à 5/5 PV, ennemis ordinaires dans les bornes demandées, carte isométrique et interface plane.

Un premier passage de `missions.html` a expiré après le passage de son onglet en arrière-plan (`Timeout: fixture loaded`). Sans changer le code ni les assertions, le scénario relancé et maintenu au premier plan a réussi ses 10 contrôles.

## Captures

- [Sélecteur civil Difficile sur ordinateur](../../screenshots/civilian-defense-difficulty-desktop.png).
- [Partie réelle : HUD, civil à 5 PV et plateau isométrique](../../screenshots/civilian-defense-difficulty-board.png).
- [Sélecteur civil Difficile à 360 px](../../screenshots/civilian-defense-difficulty-mobile.png).

## Revue et correction

Revue indépendante de `0eaa13a..54530ca` : un défaut important, aucun défaut critique ou mineur et aucun comportement écarté comme hors périmètre. Le calendrier complet manquait dans le HUD civil ; seul le décompte de la prochaine vague était affiché.

Correction : calendrier du niveau actif dans une ligne du HUD, conservé après la dernière vague et masqué après la fin de partie. Les autres objectifs n’affichent pas cette ligne. Le test moteur puis le scénario Chrome ont chacun échoué sur l’absence du calendrier avant correction, puis sont passés. Les 20 contrôles de difficulté sont à nouveau réussis ; affichage final inspecté sur ordinateur et à 360 px. La suite complète après correction réussit : 320 contrôles, 45 tests Node réussis, 0 échec, 1 test audio optionnel ignoré ; lint et build réussis.

- [HUD mobile avec calendrier complet](../../screenshots/civilian-defense-difficulty-hud-mobile.png).

Intégration du dernier `main` local dans la branche : `Already up to date.` ; base locale inchangée à `0eaa13ad564a4749d941ecedbbd435e09df84864`.

Vérification du squash `fc71d70` sur `main` : `pnpm test` réussit (320 contrôles, 45 tests Node réussis, 0 échec, 1 test audio optionnel ignoré), `pnpm lint` et `pnpm build` réussissent. Les 19 contrôles Chrome des objectifs sont également rejoués avec succès après le squash. Une ligne blanche de fin de plan détectée par `git diff --check` est retirée dans une correction documentaire ; aucun fichier de jeu ne change.

## Limites

Aucun déploiement distant demandé. Navigateurs autres que Google Chrome et test audio optionnel non exécutés.
