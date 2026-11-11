# Clinic cancellation and mission choice progression Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Track steps with checkboxes and use TDD.

**Goal:** Allow fully refunded clinic withdrawals and offer 3–6 world missions according to completed campaign missions.

**Branch:** `maxime_a/2026_11_11/23h00_feature_clinic_and_mission_choices`

**Base commit:** `2a171bfedb1c53b04eeaa27994ec15a705d3343b`

**Architecture:** Extend the existing PlayerProgress service and shared clinic dialog. Vary the existing world mission generator's array length and derive the world legend from the offers actually displayed. Retain existing persistence, campaign counters, random selection, navigation and caching.

**Tech Stack:** TypeScript 7, Vite 8, pnpm 10.20.0, native HTML dialogs, Google Chrome browser fixtures.

**Spec:** `../documents/my_request/request_model.md` (relative to repository root); original requests: withdraw a patient and refund its paid coins; increase world mission choices with completed missions.

## Global Constraints

- Work only in the nano-tactic-board-game workspace; local Git only.
- Node.js `^20.19.0` or `>=22.12.0`; pnpm 10.20.0. No new dependencies.
- Full refund, unchanged identity and HP, no automatic healing after cancellation; completed care cannot be refunded.
- Existing version 3 saves remain compatible. Persistence failures retain in-memory state and existing warnings.
- Campaign victories and defeats count once; unfinished/restarted missions and practice mode do not advance campaign progression.
- Offer counts: 0–4 completed missions: 3; 5–9: 4; 10–15: 5; 16+: 6.
- Preserve six existing world regions, objective diversity, difficulty and rewards, caching while browsing, keyboard navigation and small-screen access.
- Preserve isometric tactical map, flat UI, clinic capacity and reserve constraints, accessibility and unrelated features. No new artwork, dependencies, save version, difficulty rebalance or screen redesign.
- User explicitly requested both planning and implementation. Commit this plan, then continue implementation; integrate local main and squash merge only after required checks pass. Keep feature branch.

## Review Focus

- Stale withdrawal buttons or PlayerProgress instances must not refund twice or overwrite a completed treatment or active mission.
- Refunds must remain usable and exactly once when storage becomes unavailable, including after a successful read and failed write.
- Withdrawing the last patient must retain usable keyboard focus and update both clinic and external coin displays.
- Counts 5, 10, 15 and 16 must have exact inclusive boundaries, persist across reload and reset with a new campaign.
- Six offers must remain distinct, selectable and launchable; services, narrow layouts and offer caching must keep working.

## Task 1: Clinic withdrawal model

**Files:** Modify `src/player-progress.ts`; test `src/player-progress.test.ts`.

**Interfaces:** Add `PlayerProgress.withdrawFromClinic(id: string, admissionId?: string): string | null`; callers receive null on success and a French error on refusal, following `admitToClinic`.

- [x] Add tests for admission followed by withdrawal with zero remaining coins: exact refund, same unit/HP, freed capacity, deployable roster, persisted state and reload.
- [x] Add refusals for unknown/non-patient/finished patients, repeated and stale calls, locked services and active missions; refusal leaves saved state unchanged. Cover no later healing, readmission at normal cost and null/throwing/quota storage.
- [x] Run `pnpm test`; expect a failure because `withdrawFromClinic` does not exist.
- [x] Implement withdrawal in PlayerProgress: refresh, validate existing service and mission locks plus current patient, refund current missing HP × 5 (HP is immutable during care), validate the optional admission identity, refuse numeric overflow without losing coins, delete `inClinic` and `clinicAdmissionId`, write via existing persistence. New admissions get a UUID; legacy v3 patients without it remain supported. Healing removes both fields.
- [x] Run `pnpm test`; expect all tests passing. Commit `feat: allow refunded clinic withdrawals`.

## Task 2: Shared clinic interface

**Files:** Modify `src/clinic-panel.ts`, `tests/clinic.html`; extend existing `tests/services-integration.html` for shared-panel coverage.

**Interfaces:** Consume `withdrawFromClinic` from Task 1. Keep `createClinicPanel` signature and shared campaign/test access unchanged.

- [x] Extend real browser fixture with accessible withdrawal button and displayed amount, zero-balance refund, same HP, updated lists/occupancy and world wallet, keyboard focus, saved reload, stale and repeated clicks, storage failure and readmission. Replace only the old no-withdrawal assertion.
- [x] Open `/tests/clinic.html` in Google Chrome before UI implementation; expect failure because withdrawal control is missing.
- [x] Add `data-clinic-withdraw` buttons for patients, explain full refund in the footer, render success/error through existing live region, rerender and call `changed()`, then focus a surviving control. Keep existing admission selectors and behavior.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` and Chrome clinic plus shared service fixtures; expect PASS. Inspect desktop and narrow layouts and capture screenshots. Commit `feat: add clinic withdrawal controls`.

## Task 3: Progressive world mission offers

**Files:** Modify `src/world-map.ts`, `src/world-map-screen.ts`, `src/world-map.test.ts`; add focused `tests/world-map-progression.html` for threshold integration and reuse `tests/campaign.html` for existing campaign regressions. Reuse `tests/browser-server.mjs` economy fixture and existing world-map fixtures; change main/cache code only if evidence requires it.

**Interfaces:** Preserve `createWorldMissions(random?: () => number, completedCombats?: number): WorldMission[]`; vary length at the stated thresholds. Screen legend derives count from `open(offers)`.

- [x] Add generator tests for `[0,4,5,9,10,14,15,16,50]` with expected `[3,3,4,4,5,5,5,6,6]`. Verify distinct regions/objectives, seeded reproducibility and constant randomness for every count; keep existing deployment, difficulty and reward assertions.
- [x] Run `pnpm test`; expect failure at the first new 4-offer boundary.
- [x] Vary array length in the existing generator and update legend from actual offers; reuse six existing regions and existing cache invalidation.
- [x] Add browser coverage for all thresholds, win/loss threshold transitions, double settlement, unfinished/restarted missions, reload/reset, practice isolation, consultation/services/team-back/resize caching and six-choice keyboard selection/launch. Run in Google Chrome and inspect 6-choice desktop/narrow views.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build` and relevant Chrome scenarios: clinic, barracks, service-test mode, campaign, world-map, world-map cards, navigation and viewport plus progression. Expect PASS. Commit `feat: scale world mission choices with progress`.

## Final verification and integration

- [x] Obtain one fresh whole-branch code review; address important findings with focused RED→GREEN tests.
- [x] Record evidence and screenshots in `docs/validation/clinic-world-missions.md` and `docs/screenshots/`.
- [x] Merge latest local `main` into feature branch, resolve any conflicts preserving both intents, then run `pnpm test`, `pnpm lint`, `pnpm build` and affected Chrome checks.
- [x] Switch to local `main`, squash merge feature branch, commit `feat: add clinic refunds and progressive mission choices`, then verify resulting main with required commands and Chrome scenarios.
- [x] Report plan path, retained branch, squash SHA, validations and any real limitations. No push, deployment or branch deletion.
