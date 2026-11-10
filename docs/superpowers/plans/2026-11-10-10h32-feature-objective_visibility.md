# Objective Visibility Implementation Plan

> **For agentic workers:** Use `superpowers:executing-plans` to implement the steps and verify each affected behavior.

**Goal:** Identify protected buildings and civilians immediately, and show the escort's complete fixed route from the start.

**Architecture:** Reuse the existing isometric board, target-building and escort-route rendering. Attach a subtle protection marker to the protected sprite, and expose the already-generated escort route independently of escort activation. Keep the real movement forecast and dialogue mechanics unchanged.

**Tech Stack:** TypeScript, CSS, Vite, existing Node tests and Chrome browser fixtures.

**Spec:** Workspace `documents/my_request/request_model.md` and the user's clarification that the entire route to extraction must be visible from the beginning.

**Branch:** `maxime_a/2026_11_10/10h32_feature_objective_visibility`

**Base commit:** `cb0870b2b90fc909198232a48ca46df3857436ff`

## Original request

> dans les objectifs "protéger un batiment" il faut que le batiment à protéger soit mieux visible par le joueur sur la carte et d'une couleur plus proche du bleu avec légère surbrillance élégante.
>
> dans les objectifs "protéger les civils" il faut que les civils à protéger soit mieux visible par le joueur sur la carte avec légère surbrillance élégante.
>
> dans l'objectif "civil-escorte" il faut montrer la prévisualisation du déplacement du civil à escorter dès le début pour que le joueur adapte sa stratégie, avec une légère surbrillance élégante pour le trajet.

The user later specified: « afficher dès le début tout l’itinéraire jusqu’à l’extraction ».

## Scope and constraints

- Apply the building treatment only to the protected target in both building-defense variants; keep the enemy assault target distinct.
- Mark every living allied civilian in both civilian-defense variants. The marker must follow the sprite through movement and remain distinct from selection and danger without relying only on color.
- Display every tile of the escort's actual fixed route, including extraction, at initial deployment before any dialogue, selection, or player action. Continue showing the real next-step forecast only when its existing rules allow it.
- Keep dialogue necessary to activate movement, existing blockers, push, reinforcements, information, controls, settings, accessibility and reduced-motion behavior.
- Keep tile-bound effects isometric and HUD flat; do not add assets, new modes, gameplay rules, dependencies, or unrelated visual changes.
- The route can be blocked or the civilian displaced; present it as the fixed itinerary, not as a promise that movement will occur immediately.

## Relevant files and baseline

- `src/main.ts`: board-cell rendering, accessible labels, movement sprite clones and route visibility.
- `src/style.css`: protected-sprite highlights, shape marker and projected route styling.
- `src/objectives.ts`: escort description must reflect early route visibility while retaining the dialogue instruction.
- `tests/objectives.html`: real objective selection, deployment, building, route, dialogue, blocking, pushing and mobile checks; adapt obsolete timing assertions without weakening their other checks.
- `tests/objective-visibility.html`: focused Chrome fixture for multiple civilians, movement, protected target versus assault target, and interaction states where existing coverage is missing.
- `tests/browser-checks.html`: include the focused fixture in the existing browser regression suites.
- `src/objectives.test.ts` and `src/escort.test.ts`: existing game-rule coverage; preserve unchanged behavior assertions.
- Existing baseline on `main`: `pnpm test` 44 passed, 1 optional audio signal test skipped; `pnpm lint` and `pnpm build` passed; Chrome `tests/objectives.html` reported 16 checks passed.

## Review focus

1. Protected targets versus other buildings and the red assault target: exercise both defense variants, assault, and an ordinary building.
2. One to three civilians, movement and stacked tiles: verify markers follow real units, including during the movement presentation.
3. Escort before dialogue, while blocked and after activation: verify all route cells, accessible labels, inactive state, next-step behavior and no early reinforcements.
4. Selection, danger, health bars, small screens and reduced motion: verify interaction feedback remains visible and the route stays on projected cells.
5. Objective copy and accessible descriptions: explain early visibility, retain the dialogue instruction and identify protected targets without relying on color.

## Task 1: Cover and reveal the escort route

**Files:** `tests/objectives.html`, `src/main.ts`, `src/objectives.ts`.

- [ ] Replace the two assertions requiring a hidden route with checks that every fixed-route cell is visible and accessible before dialogue, including extraction; retain checks that the escort is inactive and no reinforcement has started.
- [ ] In Chrome, run `http://127.0.0.1:5174/tests/objectives.html`; verify the new early-route assertion fails against the baseline.
- [ ] Render the existing route from mission initialization, regardless of `escortActive`. Preserve `escortMovementPreview` and existing active, blocked, dialogue and reinforcement behavior. Update the objective description to say dialogue starts the escort.
- [ ] Rerun the Chrome scenario in normal and reduced motion. All existing behavior assertions and new route checks pass.

## Task 2: Mark protected targets

**Files:** `tests/objectives.html`, `tests/objective-visibility.html`, `tests/browser-checks.html`, `src/main.ts`, `src/style.css`.

- [ ] Add browser checks for the blue protected building, ordinary and enemy buildings, both civilian-defense variants, three civilians, accessible identification, and movement of a protected civilian. Check selection and hover preserve their feedback.
- [ ] Run the focused Chrome fixture and verify the new protection assertions fail against the baseline.
- [ ] Apply a restrained blue treatment and a distinct protection shape to the protected building and each protected civilian. Attach the civilian marker to the moving unit representation; retain existing hover, selection, danger and health feedback. Keep the route's projected dashed treatment subtle and readable.
- [ ] Rerun both objective fixtures and inspect desktop and 360 px layouts, including the route and protected sprites. Verify normal and reduced-motion behavior.

## Task 3: Complete verification and integration

- [ ] Run `pnpm test`, `pnpm lint`, and `pnpm build`.
- [ ] Run `pnpm test:browser`; in Google Chrome open `tests/objectives.html`, `tests/objective-visibility.html`, `tests/isometric.html`, and `tests/tactical-readability.html`, inspect their reported results and visual output.
- [ ] Review the whole branch against this plan and the request, including accessibility, overlap, ordinary objectives, and moving-sprite presentation.
- [ ] Commit the implementation on this branch. Merge latest local `main`, rerun required checks, squash merge into local `main`, and verify the resulting `main` according to `readme_flow_implement.md`. Keep the plan branch.
