# Main menu and test missions implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task by task. The user explicitly requested planning and implementation in the same session.

**Goal:** Add a main menu and a QA mission flow with three distinct playable classes, shared audio options, and an in-game menu.

**Architecture:** Keep the existing DOM renderer, objective carousel, scenario generator, game engine, audio controllers, deployment, and isometric board. Add screen/dialog state to `src/main.ts`, retain the selected objective and classes across scenario regeneration, and reuse one audio control set in both menu contexts. Preserve existing gameplay fixtures while exercising the real menu flow in Chrome.

**Tech stack:** TypeScript, Vite, native DOM/dialogs, CSS, pnpm 10.20.0. No new dependencies or artwork.

**Spec:** Workspace `documents/my_request/request_model.md`; workflows `readme_flow_plan.md` and `readme_flow_implement.md`.

**Branch:** `maxime_a/2026_11_10/12h56_feature_main_menu`

**Base commit:** `9de5093710df3f5e49934c9e1ae2dad8912d7ca1`

## Original request

> Créer un menu principal pour faciliter les tests des missions. À l’ouverture du jeu, afficher une liste verticale de trois boutons : **Nouvelle partie**, **Options** et **Test**.
>
> **Nouvelle partie** : au clic, afficher « Pas encore disponible » et ne pas lancer de partie.
>
> **Options** : régler le volume général de la musique et des bruitages ; activer ou couper séparément musique et bruitages ; partager ces réglages avec la partie et les conserver pendant la navigation et les changements de partie ; revenir aux valeurs initiales au rechargement ; permettre le retour au menu principal.
>
> **Test** : choisir un objectif ou une variante dans le carrousel existant, puis sélectionner exactement trois unités jouables de classes différentes. Permettre de modifier ce choix et de revenir aux étapes précédentes. Les civils et autres unités propres aux objectifs ne comptent pas dans les trois combattants. Lancer l’objectif et l’équipe choisis avec le déploiement et les règles de mission existants ; empêcher le départ avant la sélection de trois unités.
>
> **Menu en partie** : l’engrenage en bas à droite ouvre verticalement **Retour au jeu**, **Recommencer la mission**, **Option**, **Quitter**, dans cet ordre. Recommencer conserve l’objectif et l’équipe et génère une nouvelle carte aléatoire. Option ouvre les mêmes réglages audio ; Quitter revient au menu principal. Garder accessibles la taille de carte, l’historique des renforts et les autres fonctions existantes sans ajouter d’entrée à cette liste principale.
>
> Réutiliser les composants existants, préserver les contrôles, informations et comportements du jeu, l’accessibilité, l’interface plate et la carte isométrique. Ajouter des vérifications ciblées, exécuter tests, lint et build, et vérifier les parcours concernés dans Google Chrome.

## Global constraints and decisions

- Work only in the supplied workspace. Use local Git only; do not push, publish, delete branches, or alter unrelated work.
- The clean local `main` at the recorded base is checked out separately; work on the named branch in the workspace-local worktree.
- Keep audio preferences in memory only; page reload restores the existing defaults. Do not add persistent storage.
- On resize or restart, retain the selected objective and team; restart uses the existing default map dimensions and generates a fresh scenario. Quit closes the current game and returns to the main menu.
- Reuse the five ordinary class IDs `0..4` and their `UNIT_STATS` names. Objective civilians, escort, boss, enemies and reinforcements remain governed by the existing engine.
- Use the existing settings, map-size, wave-report, music, SFX and carousel controls; reorganize access without deleting capabilities or weakening assertions.
- Native HTML controls must remain keyboard accessible and usable at narrow and short viewport sizes. The game board stays isometric; menus and HUD stay screen aligned.

## Baseline and affected surfaces

- Clean base: `pnpm test` passed 44 of 45 Node entries, with the existing opt-in audio signal check skipped; `pnpm lint` and `pnpm build` passed.
- Chrome baseline: `tests/audio-options.html` passed 5 checks, `tests/objectives.html` passed 16 checks, and `tests/deployment.html` passed 7 checks. `tests/hud-clarity.html` covers the existing history placement and responsive controls.
- Main integration: `src/main.ts`, `src/style.css`; inspect `src/map.ts`, `src/game.ts`, `src/objectives.ts`, `src/music.ts`, `src/sfx.ts` and their callers before changing behavior.
- Browser fixture and affected assertions: `tests/browser-server.mjs`, `tests/fixture.html`, `tests/objectives.html`, `tests/objective-visibility.html`, `tests/audio-options.html`, `tests/hud-clarity.html`, and restart/resize cases in existing browser scenarios. Add `tests/menu-flow.html`; preserve all substantive mission, deployment, audio and accessibility assertions when adapting navigation.
- Run commands from the front-end worktree. `pnpm test:browser` starts a server; open the relevant HTML pages and confirm their result text in Google Chrome.

## Review focus

- A selected team remains exactly three different ordinary classes through deployment, restart and resize; mission civilians and escort remain intact.
- Switching screens or restarting during asynchronous playback cancels stale effects and cannot mutate a later mission.
- Audio level and independent mute states stay synchronized across both menus and matches, then reset after reload; opening menus does not accidentally start or duplicate battle music.
- Returning from team selection preserves the intended objective, keyboard focus and useful selection; quitting cannot leave a hidden modal or invisible board intercepting input.
- Existing map-size controls, reinforcement history, mission selection, responsive geometry and keyboard navigation remain accessible after menus move.

## Task 1: Main menu, objective and team flow

**Files:** Modify `src/main.ts`, `src/style.css`, `tests/browser-server.mjs`, `tests/objectives.html`, `tests/objective-visibility.html`; create `tests/menu-flow.html`.

**Interfaces:** The existing `OBJECTIVES` and `UNIT_STATS` provide available choices. The UI keeps one selected `ObjectiveID` and up to three distinct IDs from the ordinary classes. `startMatch(map, message)` applies that selection to the real deployment reserve without deleting objective-specific units or changing the generator's default callers.

- [ ] Add a browser fixture that runs the real main menu, scenario and engine. In `tests/menu-flow.html`, check initial button order, the unavailable message without a game start, all objective variants, back navigation, selection/deselection, the three-class limit, disabled start with fewer than three, and a real mission whose deployment reserve contains exactly the selected IDs. Run this page in Chrome and observe the missing menu/selection failure.
- [ ] Implement the smallest screen/dialog transitions and matching styles. Retain the existing objective carousel and deployment; make selected class state and the selection count accessible. Hide the game and its focusable controls while the main menu is shown.
- [ ] Adapt existing objective browser scenarios to navigate through the new flow and use three appropriate classes while retaining their existing mission, target, escort, visual and mobile assertions. Adapt fixture startup for legacy combat scenarios rather than changing production behavior just for tests.
- [ ] Rerun `tests/menu-flow.html`, `tests/objectives.html`, `tests/objective-visibility.html`, and `tests/deployment.html` in Chrome; all reported checks pass. Run `pnpm test`, `pnpm lint`, and `pnpm build`.
- [ ] Commit the task with a short descriptive subject.

## Task 2: Shared audio and four-entry in-game menu

**Files:** Modify `src/main.ts`, `src/style.css`, `tests/menu-flow.html`, `tests/audio-options.html`, `tests/hud-clarity.html`, and fixture setup as needed.

**Interfaces:** One set of existing audio controls and one `SoundEffects`/`BattleMusic` pair serves main-menu and in-game options. The game-only map-size and reinforcement-history controls remain reachable from the in-game options section.

- [ ] Extend `tests/menu-flow.html` to change volume and each mute state from the main menu, launch a mission, open in-game options, verify the same state and reverse changes, return to the game, then reload and verify defaults. Assert the in-game menu has exactly the four requested entries in order and that size/history remain reachable. Run in Chrome and observe the missing/shared-menu failure.
- [ ] Implement the four-entry gear menu and shared options, preserving existing audio feedback, accessibility labels, focus return, map-size dialog and wave-report content. Keep game-only settings available in game, without adding top-level gear entries.
- [ ] Adapt presentation-dependent audio/HUD assertions to open the new options location while retaining all volume, mute, playback, mobile and history assertions. Run `tests/menu-flow.html`, `tests/audio-options.html`, `tests/hud-clarity.html`, `tests/music-integration.html` in Chrome; verify each reported result, then run `pnpm test`, `pnpm lint`, and `pnpm build`.
- [ ] Commit the task with a short descriptive subject.

## Task 3: Restart, quit and full regression

**Files:** Modify `src/main.ts`, `tests/menu-flow.html`, `tests/browser-server.mjs` and affected browser scenarios.

- [ ] Extend the browser test to select a non-default objective and three classes, start it, restart, and assert the same objective and classes with a newly generated map and fresh deployment. Exercise resize, return to game, quit during a mission, and restart/quit during asynchronous presentation; assert no stale callbacks or hidden overlays affect the next mission. Run in Chrome and observe the old restart/quit failure.
- [ ] Implement restart and quit using existing cancellation and scenario-generation paths. Preserve the selected team across resize, reset the game state on restart, stop battle playback on quit, and leave the current audio choices intact.
- [ ] Run `tests/menu-flow.html`, `tests/objectives.html`, `tests/objective-visibility.html`, `tests/deployment.html`, `tests/missions.html`, `tests/audio-options.html`, `tests/music-integration.html`, `tests/hud-clarity.html`, `tests/tactical-flow.html`, and `tests/unit-arrivals.html` in Chrome. Verify each page reports success and inspect the menu, team picker and game at desktop and mobile widths.
- [ ] Run `pnpm test`, `pnpm lint`, and `pnpm build`; resolve failures without weakening existing behavior assertions. Review the entire branch against the original request.
- [ ] Commit implementation changes on the plan branch. Merge latest local `main` into it, rerun required checks, squash into local `main` with `feat: add main menu`, rerun required checks on `main`, and keep the plan branch.
