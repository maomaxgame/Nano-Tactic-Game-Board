# Objective Readability Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement and verify the tasks in order.

**Goal:** Keep the escort itinerary visible over forests and show the existing fortress artwork for all building-objective targets, with a restrained blue defense tint.

**Architecture:** Preserve mission generation and rules. Adjust projected terrain/route layering and the target building's displayed artwork and geometry; keep ordinary buildings and tactical overlays unchanged. Exercise the actual UI with deterministic browser fixtures.

**Tech Stack:** TypeScript, CSS, Vite, existing Node tests and Google Chrome browser fixtures.

**Spec:** Workspace `documents/my_request/request_model.md`.

**Branch:** `maxime_a/2026_11_10/11h51_fix_objective_readability`.

**Base commit:** `95875d81996c29aade40599299594b91c94396e4`.

## Original request

> # Améliorer la lisibilité des objectifs
>
> ## Escorter la cible
>
> - Rendre la prévisualisation de tout l’itinéraire du civil clairement visible sur chaque case traversée, y compris les cases de forêt où elle est actuellement masquée.
> - Conserver l’affichage du trajet dès le déploiement, avant le dialogue, jusqu’à la zone d’extraction. Le terrain et les autres informations tactiques doivent rester lisibles.
> - Préserver la distinction entre l’itinéraire fixe et l’indication du prochain déplacement, ainsi que les règles de déplacement existantes.
>
> ## Défendre le bâtiment
>
> - Utiliser systématiquement le sprite existant de la forteresse pour le bâtiment cible, dans les deux variantes de l’objectif : avec ou sans limite de tours.
> - Réduire la coloration bleue du bâtiment protégé : appliquer une teinte légère et élégante, tout en conservant un repère de protection visible.
>
> ## Détruire le bâtiment
>
> - Utiliser systématiquement le même sprite de forteresse pour le bâtiment ennemi à détruire.
> - Conserver une identification claire de la cible ennemie et les règles actuelles de la mission.
>
> ## Vérification
>
> - Préserver la vue isométrique, les contrôles, l’accessibilité et les autres fonctionnalités existantes.
> - Ajouter ou adapter les tests ciblés sans supprimer ni affaiblir les vérifications existantes. Exécuter `pnpm test`, `pnpm lint` et `pnpm build`.
> - Dans Google Chrome, vérifier visuellement le trajet sur forêt et sur terrain ordinaire, avant et après l’activation de l’escorte, ainsi que l’apparence du bâtiment cible dans les trois variantes concernées.

## Constraints and assumptions

- “Fortress” means the existing fortress sprite for the designated target, including when the selected game cell represents a house. Do not change its underlying building ID, location, hit points, AI, victory rules, or other game state.
- Describe the target consistently with its displayed fortress artwork. Preserve the accessible objective role, target health, protection marker, enemy identification, and health-bar placement, including when a unit shares the cell or the target becomes a ruin.
- Display the fixed route before dialogue and throughout the escort; retain separate next-step, extraction, selection, attack, movement, fire, and other tactical feedback. Keep the route projected on its tiles and readable without concealing unit sprites or the forest.
- Preserve normal building artwork outside the three target variants, existing behavior, responsive layouts, controls, settings, reduced motion, and the 2D isometric map. No new assets, dependencies, gameplay features, or unrelated redesign.
- No unresolved product decision blocks the task. The strength of the lighter blue tint is a visual judgment checked in Chrome.

## Files and baseline

- `src/main.ts`: `renderCell`, projected terrain and route rendering, target sprite selection, accessible description, and health-bar head geometry; `renderMap` is its caller.
- `src/style.css`: route/terrain layering, protected target tint, and projected overlays.
- `src/interaction.ts` and `src/interaction.test.ts`: enemy forecast names must match displayed objective artwork, including intercepted shots and ordinary houses.
- `tests/browser-server.mjs`: deterministic objective fixture with forest route and a house available as each objective target.
- `tests/objective-visibility.html`: focused browser checks for target sprite, unchanged game IDs, protection marker, accessible roles, forest route visibility and next-step separation; preserve all existing assertions.
- Existing `tests/objectives.html`, `tests/isometric.html`, `tests/tactical-readability.html`, `tests/forest-fire.html`, `src/objectives.test.ts`, and `src/escort.test.ts` cover objective behavior, layout, terrain, and rules.
- Baseline on `main`: `pnpm test` 44 passed, 1 optional audio test skipped; `pnpm lint` and `pnpm build` passed; Chrome `tests/objectives.html` passed 16 checks and `tests/objective-visibility.html` passed 4 checks.

## Review focus

1. Multiple adjoining forest route cells: the actual projected marks remain visible over terrain from deployment through dialogue, without covering the unit or other overlays.
2. Targets whose game model is a house: both defenses and assault show the fortress while retaining their original building ID, health, accessible objective role, and rules.
3. Unit sharing the target and ruined targets: fortress sprite, health bar, and markers remain aligned and readable.
4. Existing fortress and ordinary houses: fortress targets remain correct and non-target buildings are unchanged.
5. Desktop and narrow viewports: selection, next-step, extraction, fire, health, accessibility labels, and isometric projection remain available.

## Task 1: Forest route visibility

**Files:** `tests/browser-server.mjs`, `tests/objective-visibility.html`, `src/main.ts`, `src/style.css`.

- [x] Add a deterministic fixture whose fixed route includes adjacent forest and ordinary cells; add checks for each route marker's rendered stacking relative to its forest artwork, its accessible label, and unchanged inactive/active behavior. Include next-step and extraction checks where applicable.
- [x] Run `pnpm test:browser`, open `http://127.0.0.1:5174/tests/objective-visibility.html` in Google Chrome, and confirm the forest layering assertion fails for the existing occlusion.
- [x] Adjust projected rendering/layering at the narrowest responsible point, keeping terrain, units and tactical feedback readable.
- [x] Re-run the focused fixture in Chrome; inspect adjacent forest and ordinary tiles before and after activation at desktop and 360 px widths.

## Task 2: Fortress objective appearance

**Files:** `tests/browser-server.mjs`, `tests/objective-visibility.html`, `src/main.ts`, `src/style.css`, `src/interaction.ts`, `src/interaction.test.ts`.

- [x] Add browser checks comparing target artwork with the existing fortress artwork for both defense variants and assault when the underlying target is a house. Assert its game ID and objective health remain unchanged, the accessible role and fortress description match the display, and ordinary buildings remain unchanged. Cover enemy forecast names, including intercepted shots, with a focused interaction test.
- [x] Run the focused Chrome fixture and confirm its new target-artwork assertion fails on the baseline.
- [x] Reuse fortress artwork for target presentation, align displayed health geometry and accessible description to that artwork, and soften only the protected target's blue filter. Preserve all objective rules and distinct enemy/protection markers.
- [x] Re-run the focused Chrome fixture and visually inspect all three target variants, including a unit sharing the target and the ruined target where applicable.

## Task 3: Verification and integration

- [x] Run `pnpm test`, `pnpm lint`, and `pnpm build`.
- [x] With `pnpm test:browser` running, open Chrome fixtures `tests/objective-visibility.html`, `tests/objectives.html`, `tests/isometric.html`, `tests/tactical-readability.html`, and `tests/forest-fire.html`; inspect reported outcomes and affected visual behavior.
- [x] Review the complete branch against the request and the review focus; record any limitation or necessary deviation.

Commit implementation changes on this branch. Merge latest local `main` into the branch and rerun required checks. Squash merge into local `main`, then verify resulting `main` with the required checks, per `readme_flow_implement.md`. Keep the plan branch.
