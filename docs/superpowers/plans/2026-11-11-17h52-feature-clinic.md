# Clinic Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add paid, persistent, one-combat healing through the clinic on the world map.

**Branch:** `maxime_a/2026_11_11/17h52_feature_clinic`

**Base commit:** `34834571248b6fdcf6e972025bf5eceaee1c7fa8`

**Architecture:** Keep hospital status on existing owned unit instances in `PlayerProgress`, preserving the version-2 save format through an optional, validated field. Let the world screen open a native clinic dialog; use existing portraits, health bars and buttons. The campaign mission lifecycle remains the only trigger for healing.

**Tech Stack:** TypeScript, native DOM/dialog, CSS, Vite, pnpm; no new dependencies.

**Spec:** [validated clinic requirements](../specs/2026-11-11-clinic.md). The original workspace request `../../../../documents/my_request/request_model.md` was replaced with a barracks request during implementation; the user explicitly confirmed this goal remains clinic-only. Approved map reference: `../../../../documents/my_request/previews/world-map-clinic-preview-v2.png`. The panel preview `clinic-panel-preview.png` supplies a visual direction, not fixed example player data.

## Original request and scope

Implement the complete request: fixed clinic cross on western Aster; labels below markers; all marker centers separated by at least three times the larger radius; hover/focus/press feedback; accessible responsive clinic panel; advance payment at 5 coins per missing HP; at most three patients while keeping one deployable unit; no withdrawal; full healing after one completed campaign victory or defeat; persistence, migration and exactly-once results. A defeated squad may continue with healed patients.

Exclude recruitment, revival, partial/instant healing, timers, cancellation, new artwork, changed mission rewards, changes to the tactical isometric projection and remote operations. Implement and squash into local `main` as explicitly requested by the workspace implementation workflow; preserve the plan branch.

## Global Constraints

- Work only inside `nano-tactic-board-game`; local Git only; preserve unrelated work.
- Node.js `^20.19.0` or `>=22.12.0`; pnpm `10.20.0`.
- Preserve all existing controls, information, accessibility, mission navigation and save behavior.
- World-map artwork remains unchanged; HUD/dialog remain flat. Build the small medical icon as native markup/CSS, consistent with the existing SVG interface icons.
- Prices: `(PVmax - PV actuels) × 5`; capacity 3; at least 1 available unit.
- All completed campaign outcomes heal; test missions, incomplete results and repeated result rendering do not.
- Keep labels below complete markers with a visible gap. `distance >= 3 × max(rayonA, rayonB)` in displayed coordinates on every tested viewport. Enclosing circles for square icons are mathematical, not drawn.
- Use Google Chrome for browser checks, including keyboard and small-screen visual inspection.

## Decisions

- `RosterUnit.inClinic?: true` denotes an admitted, still-wounded patient. Absent flag means available, so existing version-2 saves retain all progress. Reset removes patients with the rest of the replaced campaign.
- Refuse admissions while a persisted campaign mission is active; its initial roster snapshot cannot be changed safely. The test-world entry may inspect the persistent clinic but test battles never advance it.
- Clinic marker uses approximately original-artwork coordinates `x: 13%, y: 31%`, west of Aster, with no mission circle. Scale visual radii when needed and stagger labels downward to satisfy spacing without changing map geography or dropping labels.
- Panel uses the existing dialog/button/portrait vocabulary, with live wallet, occupancy, wounded offers, patients, empty states and explicit blocking reasons. No example data is shipped.

## Review Focus

- A stale tab or double click must not pay twice or admit a foreign, healthy, hospitalized or newly unavailable unit.
- Malformed patient fields, over-capacity saves, all-patient rosters or patients inside a mission snapshot must not bypass validation; genuine old saves must load unchanged.
- Storage denial/quota failure must preserve exactly-once in-memory healing and show the existing persistence warning.
- A preselected unit admitted before launch must be removed from selection, and the model must also reject bypassed selections.
- Native Escape/Tab, map context-menu back navigation and responsive marker/label geometry must preserve mission access and focus.

## Task 1: Persistent clinic rules

**Files:** modify `src/player-progress.ts`, `src/player-progress.test.ts`.

**Interfaces:** add `RosterUnit.inClinic?: true`; `PlayerProgress.availableUnits: RosterUnit[]`; `clinicOffer(id: string): { cost: number, error: string | null }`; `admitToClinic(id: string): string | null` (null succeeds; error leaves state unchanged). Expose the existing save reader as `refresh(): void` for current state at world/clinic entry, preserving memory-only fallback. Existing callers retain `units`, `startMission`, `completeMission` and save version 2.

- [x] Add failing assertions for 4/10 HP costing 30, balances 29/30, three patients with a reserve and refusal of a fourth, last-reserve refusal, invalid/duplicate/healthy patients, stale instances and active mission admission.
- [x] Run `pnpm exec tsc --ignoreConfig --target ES2022 --module ES2022 --moduleResolution bundler --skipLibCheck --outDir .test-dist src/player-progress.test.ts && node .test-dist/player-progress.test.js`; expect missing clinic interface before implementation.
- [x] Implement validated patient flags and admission rules in existing state, reload storage before mutations, and reject hospital IDs in `startMission` and saved mission snapshots.
- [x] Add and run tests for old saves without flags, corrupt flags/capacity, cloning isolation, reload, denied storage, reset, test/incomplete/repeated/stale results, and loss of all deployed units with patients remaining.
- [x] Heal patients once in `completeMission`, clear flags before total-loss evaluation and preserve existing reward/loss rules. Run the focused command above; expect campaign and clinic assertions to pass.
- [x] Commit `feat: add persistent clinic care`.

## Task 2: World-map clinic and campaign integration

**Files:** create `src/clinic-panel.ts`, `src/clinic-panel.css`, `tests/clinic.html`; modify `src/world-map-screen.ts`, `src/world-map.css`, `src/main.ts`, `tests/browser-checks.html`, and only affected presentation assertions in existing browser fixtures.

**Interfaces:** `createClinicPanel(host: HTMLElement, progress: PlayerProgress | undefined, changed: () => void)` returns `open(trigger: HTMLElement)`, `close(restoreFocus?: boolean)` and `isOpen`; optional fourth `progress?: PlayerProgress` argument on `createWorldMapScreen` preserves existing fixture callers. Dialog consumes Task 1's offer/admission API and announces changes.

- [x] Add a browser fixture using existing `economy-frame.html`/`economyFixture` hooks. Verify marker, legend, native dialog, price/payment/reload, disabled reasons, hospital selection exclusion, full healing on a campaign defeat, stable mission offers, stale admission and focus restoration. Add clinic and existing campaign scenarios to world regression suite.
- [x] Run `pnpm test:browser`, open `/tests/clinic.html` in Google Chrome; expect failure on missing clinic marker before UI implementation. Also run existing world/campaign scenarios as visual baseline.
- [x] Add medical cross marker at fixed artwork coordinates, label below, stable hover/focus/pressed feedback and legend. Recalculate visual radii and downward label offsets on resize/load/open, checking all markers and label bounds; preserve capital IDs and mission navigation.
- [x] Build the native dialog with existing styles, portraits and meters. Show wallet, occupancy, rates/delay, wounded prices and actionable reasons, locked patient rows and empty states. Use DOM dataset/text assignments for opaque saved IDs; do not inject them into HTML. Update wallet, warning and focus after each transaction.
- [x] Pass existing `PlayerProgress` from `main.ts`, filter patients from team choices and stale selections, and recover a rejected stale launch without starting a mission. Preserve Escape, context-menu navigation and modal focus boundaries.
- [x] Add geometry assertions at 1280×720, 1024×600, 640×360 and 320×480: all center distances, complete marker/label separation, label/label separation, visible geography and usable controls. Check modal scrolling/closure and touch activation at small sizes.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, `git diff --check`; expect zero failures. In Chrome run `/tests/browser-checks.html?world`, then inspect actual clinic empty, paid, blocked and patient states, hover, keyboard and 320px panel.
- [x] Record results and screenshots in `docs/validation/2026-11-11-clinic.md` and `docs/screenshots/clinic-*.png`; commit `feat: add world map clinic`.

## Task 3: Review and local integration

**Files:** this plan, validation record and any necessary fixes only.

- [x] Obtain an independent whole-branch review against the spec and Review Focus; address important findings with regression checks. Two stale-tab issues fixed through RED→GREEN Chrome tests (external rewards/healing and external mission/lost-campaign recovery); no deferred minors.
- [x] Merge latest local `main` into the plan branch, inspect changes since Base commit and rerun required checks if integration changes code. At integration, local `main` was still at the recorded Base commit; merge reported already up to date and introduced no code changes.
- [x] Switch to local `main`, squash merge this branch and commit `feat: add clinic care` after checks pass. Keep the plan branch and do not push.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`, `git diff --check` on resulting `main`; confirm clean status and report squash SHA plus browser evidence and limitations. All passed on the merged code; only this completion bookkeeping and the validation record were then updated.

## Initial evidence

- Repository clean on local `main` at Base commit; work continues on the named branch in the existing checkout, with no unrelated work requiring a worktree.
- Baseline `pnpm test`: 49 pass, 1 optional audio signal test skipped, 0 fail.
- Baseline `pnpm lint` and `pnpm build`: pass.
- No unresolved product decisions block implementation; proceeding inline under the explicit plan-and-implement request.
