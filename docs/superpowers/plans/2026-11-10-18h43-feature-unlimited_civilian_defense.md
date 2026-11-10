# Unlimited Civilian Defense Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Track steps with checkboxes.

**Goal:** Appliquer les trois difficultés demandées à `defend-civilians-unlimited`, depuis le choix de mission jusqu'au résultat du combat.

**Architecture:** Ajouter une table de paramètres dans `objectives.ts` et la brancher sur les mécanismes existants de génération d'armée et de sélection de difficulté. Conserver les règles de résultat, de contrôle des civils et de renforts si les tests prouvent qu'elles répondent déjà à la demande.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, tests Node et scénarios HTML dans Google Chrome.

**Spec:** `../documents/my_request/request_model.md` (depuis la racine du dépôt frontend).

**Branch:** `maxime_a/2026_11_10/18h43_feature_unlimited_civilian_defense`

**Base commit:** `c08b24ada569e1022135c826584030b228ef46c4`

## Demande et comportement attendu

Vérifier et corriger l'objectif existant sans modifier les autres missions. Chaque Civil est allié, contrôlable et commence avec 5 PV.

| Niveau | Civils au départ | Ennemis au départ, bornes incluses |
| --- | --- | --- |
| 1 — Facile | 3 | 3–5 |
| 2 — Moyen | 2 | 5–7 |
| 3 — Difficile | 1 | 7–9 |

Types ennemis ordinaires tirés avec le générateur existant. Aucune limite de tours ni aucun renfort. Victoire uniquement si tous les ennemis sont éliminés et au moins un Civil survit. La mort du dernier Civil entraîne une défaite même si des soldats survivent ou si le dernier ennemi meurt simultanément. Les pertes partielles de civils et la perte de tous les soldats ne terminent pas la mission tant qu'un Civil et un ennemi survivent.

## Global Constraints

- Travailler uniquement dans le workspace `nano-tactic-board-game`, avec Git local.
- Préserver les autres objectifs, notamment `defend-civilians-timed`, et les objectifs secondaires.
- Conserver commandes, informations, accessibilité, réglages et retours au joueur.
- Carte toujours en vue 2D isométrique ; HUD plat et aligné sur l'écran.
- Aucun artwork, nouvelle dépendance, nouvelle mécanique ou refonte hors de cette correction.
- Préserver le travail et l'historique existants ; squash local dans `main` après validation, branche conservée.

## Hypothèses et état initial

Facile par défaut, cycle de difficulté, placement et actions des civils suivent les conventions déjà présentes. Le prompt fixe les bornes inclusives et la priorité de défaite simultanée ; aucune décision bloquante. Checkout propre sur le dernier `main` local : branche dédiée dans ce checkout, aucun worktree supplémentaire nécessaire.

La variante sans limite ignore actuellement la difficulté, tire 1–3 civils et conserve l'armée de la carte source. La variante temporisée possède déjà les mécanismes nécessaires. Baseline : `pnpm test` passe (45 entrées Node réussies, un contrôle audio optionnel ignoré), `pnpm lint` et `pnpm build` passent ; `tests/difficulty.html` affiche 20 contrôles réussis dans Google Chrome.

## Review Focus

- Les civils et l'armée maximale doivent tenir sur les cartes générées sans écraser soldats, bâtiments ou zone de déploiement.
- Tous les types ordinaires, dont Medic et ses fléchettes, doivent conserver leur état initial.
- Le dernier Civil doit pouvoir se déplacer et garder la mission jouable sans soldats ; les objectifs secondaires ne doivent pas changer le résultat principal.
- Aucun tour tardif ne doit provoquer de victoire ou de renfort ; la défaite civile reste prioritaire à une élimination simultanée.
- Annulation, redémarrage et redimensionnement doivent préserver la difficulté de la partie active ; clavier, focus, couleurs et affichage à 360 px restent accessibles.

## Task 1: Paramètres et comportement du moteur

**Files:** modifier `src/objectives.ts`, `src/game.ts`, `src/difficulty.test.ts`, `src/objectives.test.ts`. Vérifier `src/interaction.ts` sans le modifier si le HUD existant suffit.

**Interfaces:**
- Consumes: `createGame(map, random, deployment, objective, difficulty)`, `moveUnit(game, from, to)`, `endTurn(game)`, `runEnemyTurn(game, random)`, `missionText/missionObjective/missionCountdowns`.
- Produces: `UNLIMITED_CIVILIAN_DEFENSE_DIFFICULTIES` (id, label, civilians, enemies) ; état réel `mission.difficulty`, `mission.civilianCount`, `mission.turnLimit` et armée initiale.

- [x] Ajouter les attentes littérales pour les tirages 0/.5/.99999 : 3 civils et 3/4/5 ennemis ; 2 et 5/6/7 ; 1 et 7/8/9. Vérifier PV, défaut Facile, types ordinaires, Medic, carte source inchangée et placement légal sur cartes générées.
- [x] Couvrir déplacement réel sans soldats, pertes partielles, dernier Civil mort avec soldats survivants, élimination de tous les ennemis et défaite simultanée. Vérifier la stabilité des paramètres pendant 30 tours sans limite ni renfort, et les textes du HUD.
- [x] Adapter les anciennes assertions propres à la variante sans limite : elle dépend désormais de la difficulté ; Facile possède toujours trois civils. Maintenir leurs assertions de résultat, déploiement et progression. Isoler les tests de résultat de l'armée aléatoire comme pour les autres défenses.
- [x] Exécuter `pnpm test` avant le code. Expected: échecs sur difficulté, effectifs et armée ; autres objectifs inchangés.
- [x] Ajouter la table et son utilisation minimale dans `configureObjective`. Ne pas modifier les calendriers ni les règles communes de résultat si les tests les valident.
- [x] Exécuter `pnpm test`. Expected: aucun échec, autres objectifs compris. Commit : `feat: add unlimited civilian defense difficulties`.

## Task 2: Sélection accessible et vérification complète

**Files:** modifier `src/main.ts`, `tests/difficulty.html`, `tests/objectives.html` ; créer un compte rendu dans `docs/superpowers/validation/2026-11-10-unlimited_civilian_defense.md`. Inspecter les captures natives CUA dans la session.

**Interfaces:**
- Consumes: table et état de mission de Task 1, sélecteur et stockage de difficulté existants.
- Produces: quatrième vignette de défense avec cycle 1→2→3→1, description exacte, HUD et partie active cohérents.

- [x] Étendre `tests/difficulty.html` : navigation clavier, couleurs/focus, effectifs 3/2/1 et 5/7/9 avec tirage haut, descriptions, absence de compteurs, annulation/redémarrage/redimensionnement, déplacement du dernier Civil sans soldats, carte isométrique et HUD/vignette lisibles à 360 px.
- [x] Adapter `tests/objectives.html` : Facile sans limite contient trois civils ; préserver les contrôles des sept missions.
- [x] Exécuter le scénario de difficulté dans Chrome avant le code. Expected: échec sur la sélection de difficulté de la variante sans limite.
- [x] Brancher la table au sélecteur et afficher les paramètres exacts en réutilisant couleurs, focus, navigation, stockage et textes existants. Garder les descriptions temporisées inchangées.
- [x] Exécuter `pnpm test`, `pnpm lint`, `pnpm build`. Expected: réussite de chaque commande.
- [x] Démarrer `pnpm test:browser` ; ouvrir dans Google Chrome `/tests/difficulty.html`, `/tests/objectives.html`, `/tests/objective-visibility.html`, `/tests/menu-flow.html` et `/tests/deployment.html`. Expected: chaque page indique sa réussite ; inspecter visuellement la variante sans limite sur bureau et à 360 px. Consigner résultats et captures.
- [x] Revue indépendante du diff et de la couverture ; corriger les défauts importants avec test de régression. Commit : `feat: expose unlimited civilian difficulty selection`.

Finalisation après Task 2 : intégrer le dernier `main` local, refaire les contrôles requis, puis squash local dans `main`. Refaire tests, lint, build et scénarios concernés sur `main` ; rapporter le SHA final et conserver la branche.

## Validation et compte rendu

Chaque critère numéroté du prompt est couvert par Task 1 ; Task 2 couvre les contrôles et informations utilisateur ainsi que la non-régression navigateur. Rapporter comportements implémentés, commandes réellement exécutées, résultats Chrome, plan/branche/commits et toute limite restante. Ne pas publier ni pousser.
