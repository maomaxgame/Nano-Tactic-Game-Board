# Civilian Defense Difficulty Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Track steps with checkboxes.

**Goal:** Ajouter trois difficultés à `defend-civilians-timed`, avec paramètres, sélection et informations cohérents.

**Architecture:** Ajouter une table de paramètres dans `objectives.ts`. Réutiliser la génération d'armées, les vagues, les conditions de résultat et le sélecteur existants ; conserver les règles des autres missions.

**Tech Stack:** TypeScript, Vite, pnpm 10.20.0, tests Node et scénarios HTML dans Google Chrome.

**Spec:** `../documents/my_request/request_model.md` (depuis la racine du dépôt frontend).

**Branch:** `maxime_a/2026_11_10/18h06_feature_civilian_defense_difficulty`

**Base commit:** `0eaa13ad564a4749d941ecedbbd435e09df84864`

## Demande et critères d'acceptation

| Niveau | Civils alliés, 5 PV chacun | Tours complets | Ennemis initiaux | Taille des vagues | Arrivées |
| --- | --- | --- | --- | --- | --- |
| Facile | 3 | 15 | 3–4 | 1–3 | 4, 8, 12 |
| Moyen | 2 | 20 | 4–5 | 2–4 | 4, 8, 12, 16 |
| Difficile | 1 | 25 | 5–7 | 3–5 | 4, 8, 12, 16, 20, 24 |

Civils contrôlables ; un survivant suffit, même sans soldats. Défaite prioritaire à la mort du dernier civil. Victoire par élimination immédiate ou après la dernière phase ennemie requise. Chaque vague est annoncée un tour joueur avant son arrivée ; aucune vague hors calendrier ni après un résultat terminal. Conserver les positions et types annoncés, ainsi que le blocage des apparitions existant.

Facile par défaut. Réutiliser le cycle, les couleurs, le focus et la navigation accessibles du sélecteur de difficulté. HUD : niveau, civils survivants, durée réelle et décompte de renforts. La sélection en préparation ne modifie pas la partie active ; redémarrage et redimensionnement conservent son niveau.

## Global Constraints

- Travailler uniquement dans le workspace `nano-tactic-board-game`, avec Git local.
- Préserver les autres objectifs, notamment `defend-civilians-unlimited`, et les objectifs secondaires.
- Aucun nouvel artwork, nouvelle dépendance, nouveau mode d'affichage ou réagencement visuel.
- Carte en vue 2D isométrique ; HUD plat et aligné sur l'écran.
- Conserver les commandes, réglages et informations accessibles existants.
- Intervalles entiers inclusifs ; types ordinaires existants ; pas de nouveau système aléatoire.
- Branche dédiée depuis le dernier `main` local ; squash local dans `main` après validation, branche conservée.

## Hypothèses et décisions

Les conventions du prompt sont adoptées : Facile par défaut, tours comptés après les deux phases, arrivées au début du tour joueur. Placement des civils et règles de cases bloquées restent ceux du moteur. Aucune décision bloquante. Le dépôt est propre ; travail sur branche dédiée dans le checkout existant, sans worktree supplémentaire.

## Review Focus

- Armée initiale et civils doivent coexister sur les cartes générées sans écraser alliés, bâtiments ou zone de déploiement.
- Les tirages de chaque vague doivent être indépendants ; types et positions ne doivent pas changer entre annonce et arrivée.
- Le dernier civil peut mourir pendant la dernière phase ennemie ou en bloquant un renfort : priorité à la défaite et annulation du reste.
- Une partie sans soldats doit rester jouable via les civils ; les objectifs secondaires restent distincts du résultat principal.
- Une sélection annulée, un redémarrage et un redimensionnement doivent conserver la difficulté réelle de la partie, y compris sur mobile.

## Task 1: Paramètres, moteur et textes de mission

**Files:** modifier `src/objectives.ts`, `src/game.ts`, `src/interaction.ts`, `src/difficulty.test.ts`, `src/objectives.test.ts`.

**Interfaces:**
- Consumes: `createGame(map, random, deployment, objective, difficulty)`, `endTurn(game)`, `runEnemyTurn(game, random)`, `moveUnit(game, from, to)`.
- Produces: `CIVILIAN_DEFENSE_DIFFICULTIES` (id, label, civilians, rounds, enemies, waveSize, waveTurns), état `game.mission.difficulty/civilianCount/turnLimit`, calendriers exacts et textes calculés depuis cet état.

- [x] Ajouter les tests de création avec attentes littérales : niveaux 1/2/3 → 3/2/1 civils et 15/20/25 tours ; tirages 0/.99999 → 3/4, 4/5 et 5/7 ennemis initiaux. Vérifier PV, types ordinaires, Medic, carte source inchangée, défaut Facile, paramètres stables et cartes générées.
- [x] Ajouter les tests de chaque calendrier jusqu'au dernier tour : annonces à T−1, bornes basses/hautes alternées 1/3, 2/4, 3/5, positions/types conservés, aucune arrivée dupliquée, aucun tour gagné prématurément.
- [x] Ajouter les tests de survie avec pertes partielles et sans soldats, déplacement réel d'un civil, priorité de défaite simultanée, victoire anticipée avec vague prévue/annoncée, blocage à 2 PV, manque de cases et dernier civil tué par renfort.
- [x] Adapter les assertions obsolètes limitées à cette mission : ancien nombre aléatoire de civils et ancienne cadence de cinq tours. Maintenir les assertions de la variante sans limite.
- [x] Exécuter les tests avant le code ; confirmer les échecs attendus sur difficulté, effectifs et calendrier.
- [x] Implémenter la table et son utilisation minimale dans `configureObjective`, `scheduleWave` et `generateWave`. Partager le bloc de création de l'armée existant ; conserver `updateResult` et les mécanismes de renfort si les tests confirment leurs règles.
- [x] Faire dépendre le résultat textuel de `mission.turnLimit` ; vérifier niveau, progression et compteurs du HUD avec `missionText/missionObjective/missionCountdowns/matchStatus`.
- [x] Exécuter `pnpm test`. Expected: aucun échec, anciens objectifs compris. Commit : `feat: add timed civilian defense difficulties`.

## Task 2: Sélection, intégration et preuves navigateur

**Files:** modifier `src/main.ts`, `tests/difficulty.html`, `tests/objectives.html` ; créer `docs/superpowers/validation/2026-11-10-civilian_defense_difficulty.md` et captures utiles dans `docs/screenshots/`.

**Interfaces:**
- Consumes: table et état de Task 1, `selectedDifficulty/pickerDifficulty`, `selectObjective(index, focus, activate)`, fixture `objectives-grenade`.
- Produces: sélection réelle des trois difficultés civiles, présentation cohérente et vérification complète sur ordinateur/mobile.

- [x] Étendre le scénario `tests/difficulty.html` : cycle Facile/Moyen/Difficile, bordures, focus et clavier, descriptions avec valeurs exactes, transmission au moteur, HUD et annulation de sélection.
- [x] Vérifier chaque niveau lancé, redémarrage, redimensionnement, civil contrôlable sans soldats, carte isométrique/HUD plat et lisibilité à 360 px.
- [x] Adapter `tests/objectives.html` aux trois civils Facile et à la première vague au tour 4 ; isoler son combat pour conserver les assertions de calendrier et d'affichage.
- [x] Exécuter les scénarios dans Google Chrome avant le changement UI ; Expected: échec de sélection civile/données de vignette.
- [x] Étendre le sélecteur existant à cette mission et composer sa description depuis la table. Aucun nouveau sélecteur ni CSS si les styles existants suffisent.
- [x] Exécuter `pnpm test`, `pnpm lint`, `pnpm build`. Expected: codes de sortie 0.
- [x] Démarrer `pnpm test:browser`, ouvrir dans Google Chrome `/tests/difficulty.html`, `/tests/objectives.html`, `/tests/objective-visibility.html`, `/tests/missions.html`. Expected: état `passed`, tous les contrôles signalés réussis, aucune erreur.
- [x] Inspecter le rendu réel ordinateur et mobile ; enregistrer captures et résultat des commandes dans le document de validation. Commit : `feat: expose civilian mission difficulty selection`.

## Finalisation

- [x] Revue indépendante de toute la branche selon le prompt et Review Focus ; corriger les défauts importants avec test de régression. Constat retenu : ajouter le calendrier complet des renforts au HUD civil, en conservant le décompte de la prochaine vague.
- [x] Intégrer le dernier `main` local dans la branche et rejouer les contrôles nécessaires.
- [ ] Squash local sur `main` : `feat: add civilian defense difficulties` ; conserver la branche.
- [ ] Vérifier `main` : `pnpm test`, `pnpm lint`, `pnpm build`, dépôt propre et scénarios navigateur toujours réussis.
- [ ] Rapport final en français : comportement, validations, limites, chemin du plan, branche et SHA du squash.

