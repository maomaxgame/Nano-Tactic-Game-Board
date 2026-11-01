# Mouse Interactions Implementation Plan

> Execute this plan inline with `superpowers:executing-plans` and use TDD for behavior changes.

**Goal:** Make the tactical map comfortable to pan and navigate with the mouse while preserving existing game and keyboard actions.

**Architecture:** Keep game rules in `interaction.ts`, pointer handling and cancellation in the existing UI, and presentation in `style.css`. Isolate the drag threshold and scroll calculation only as needed for the existing Node test runner; verify real pointer, focus, and dialog behavior in a browser.

**Tech Stack:** TypeScript, Vite, native DOM and CSS, existing Node test runner.

**Branch:** `maxime_a/2026_11_01/10h50_feature_mouse_interactions`

**Base commit:** `8746d46306d4053efbb645a7aa9460ba4a5d0c83`

**Spec:** `../documents/my_request/request_model.md` (reproduced below).

## Original request

### Améliorer les interactions à la souris

Dans `nano-tactic-game-board-front/`, améliore les contrôles du jeu avec les comportements suivants.

#### Déplacement de la carte

- Permettre de déplacer la vue de la carte en maintenant le bouton gauche de la souris enfoncé et en déplaçant la souris.
- Distinguer un simple clic d'un glissement : déplacer la carte ne doit pas sélectionner, désélectionner ou déplacer une unité, ni déclencher une autre action de jeu.
- Conserver le défilement existant et les contrôles au clavier.

#### Clic droit : retour ou annulation

- Utiliser le clic droit pour annuler l'interaction en cours ou revenir à l'état précédent. Par exemple, fermer un menu ou une fenêtre ouverte en priorité ; sinon, désélectionner l'unité sélectionnée.
- Ne pas annuler une action de jeu déjà validée. S'il n'y a rien à annuler, ne pas modifier l'état du jeu.
- Empêcher le menu contextuel du navigateur d'apparaître dans les zones où le clic droit est utilisé par le jeu.

#### Désélection au clic gauche

- Lorsqu'une unité alliée est sélectionnée, un simple clic gauche dans l'interface de jeu sur une zone qui n'est ni un élément sélectionnable ni la cible d'une action valide de cette unité doit la désélectionner. Exemple : une case vide hors de sa portée de déplacement.
- La sélection d'une autre unité, les actions valides de l'unité et les commandes de l'interface doivent continuer à fonctionner.

#### Retour visuel au survol

- Ajouter un retour visuel clair au survol de chaque élément cliquable, notamment les unités, les cases interactives et les commandes de l'interface.
- Garder visibles les indications de sélection, de portée et d'action existantes. Un élément indisponible ne doit pas paraître utilisable.
- Préserver les indications de focus et l'accessibilité au clavier.

#### Vérification

- Ajouter ou adapter les tests pertinents, puis exécuter `pnpm test` et `pnpm build` depuis `nano-tactic-game-board-front/`.
- Vérifier dans le navigateur le glissement et le clic simple, le clic droit selon le contexte, la désélection, les actions existantes et les effets de survol.

## Constraints and decisions

- Work on this branch from the recorded local `main`; preserve unrelated work. Local squash merge is authorized by `readme_flow_implement.md` after all checks pass.
- Use the existing game rules and DOM; no dependency, new game action, touch-specific behavior, or redesign is requested.
- Treat small pointer movement as a click. Once the drag threshold is crossed, keep the gesture a drag even if the pointer returns to its start. Preserve the existing explicit invalid attack feedback for Shift-click and the A key.
- Clicking an occupied cell continues to select, inspect, or attack according to existing rules. A normal click on an invalid empty cell deselects a friendly unit without changing the match; a blank game area does likewise, while UI controls keep their behavior.
- Close the modal before the settings menu, and close either before deselecting. Cancellation does not roll back committed moves, attacks, timers, or turn changes.
- Interactive hover must not overwrite the existing selected, move, range, target, or focus indicators; disabled controls receive no active hover treatment.

## Expected files and interfaces

- `src/interaction.ts` and `src/interaction.test.ts`: `chooseCell(...)` invalid empty-cell behavior and regression tests for legal moves, selections, attacks, and explicit invalid attacks.
- `src/main.ts`: pointer gesture wiring, suppressing drag-generated clicks, context-menu cancellation priority, blank-area deselection, dynamic interactive-cell state, and unchanged keyboard/scroll handling.
- `src/panning.ts`, `src/panning.test.ts`, and `package.json`: small tested gesture calculation and test script inclusion if needed by the Node runner.
- `src/style.css`: available-only hover feedback, dragging feedback, unchanged focus and tactical markers.
- `docs/game-rules.md`: document mouse pan, click cancellation, and right-click behavior.
- No fixtures, external APIs, or dependencies are expected to change.

## Review focus

- Small pointer jitter still clicks; an out-and-back drag never clicks, even when scroll cannot move at a board edge.
- Drag from an occupied cell to a legal target, outside the original cell, or beyond the viewport never commits an action; next click and keyboard activation still work.
- Right-click on a dialog, menu, selected unit, and empty state respects priority and never reverses a completed move or attack.
- Invalid empty cells, other units, valid moves/attacks, Shift-click invalid attacks, and non-cell interface controls retain their distinct outcomes.
- Hover feedback remains visible alongside selected/range/target markers, does not suggest disabled actions, and keeps keyboard focus visible.

## Tasks

### Task 1: Normal-click selection behavior

- [x] Add failing tests showing a selected friendly unit is deselected on an unreachable or blocked empty cell without changing the game; cover an already-moved unit and retain explicit invalid attack behavior.
- [x] Run `pnpm test`; confirm these tests fail for the missing deselection.
- [x] Update `chooseCell` to deselect only for ordinary invalid empty-cell choices; retain legal movement, unit inspection/selection, and explicit attack feedback.
- [x] Run `pnpm test` and commit the behavior and tests.

### Task 2: Mouse gestures and cancellation

- [x] Add failing focused tests for the pan threshold, scroll direction, sticky drag classification, and reset for the next gesture.
- [x] Run `pnpm test`; confirm the new behavior is missing.
- [x] Implement mouse-only pan on the scrollable map, including capture/cancellation as needed to prevent a drag click and preserve normal click, scrolling, and keyboard behavior. Keep scrollbars usable.
- [x] Add context-menu handling and blank-interface deselection with the priority and exclusions above. Keep committed action feedback and timers intact.
- [x] Run `pnpm test` and `pnpm build`; commit the code and tests.

### Task 3: Visual feedback and full validation

- [x] Add hover treatment for available cells, units, and interface controls without masking tactical states or keyboard focus; avoid hover styling on disabled controls.
- [x] Update game rules with the mouse controls and cancellation behavior.
- [x] Run `pnpm test` and `pnpm build`.
- [x] In a browser verify click versus drag, drag across cells and at edges, scrolling and keyboard navigation, each right-click priority, normal deselection, unit selection, legal move and attack, invalid explicit attack, UI commands, hover states, and disabled/focus states.
- [x] Review the entire branch against this plan and request, resolve material findings, and commit all implementation changes.
- [x] Merge the latest local `main` into this branch and rerun required checks.

Squash merge into local `main`, then rerun `pnpm test` and `pnpm build` on `main`.

## Acceptance criteria

All requested behavior above is observable in the browser, with no accidental game action from a drag and no reversal of committed actions. Relevant tests, `pnpm test`, and `pnpm build` pass before and after local integration. The plan branch remains available and the final report names the squash commit and any remaining limitations.

## Implementation evidence

- `pnpm test` and `pnpm build` pass. The new tests cover invalid empty cells, movement threshold, scroll direction, persistent drag classification, and gesture reset.
- Brave verification covered normal and jittered clicks, drag over playable cells and outside the map, horizontal and vertical panning, wheel scrolling, keyboard arrows/Enter/A, Shift-click, unit selection and deselection, right-click priority, resize and end-turn controls, a legal move and attack, and preservation of those actions after cancellation. Hover, unavailable cells, tactical markers, and focus were inspected visually.
- A drag released over the HUD can produce its click on the application shell, so the capture-phase click guard is attached to the application rather than only to the map. A fresh pointer press resets the guard. Pointer capture starts on the pressed element, preserving ordinary clicks and retaining the gesture outside the map.
- The latest local `main` was still the recorded base when merged into the plan branch; `pnpm test` and `pnpm build` passed again afterward.
