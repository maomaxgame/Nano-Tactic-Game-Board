# Barracks and campaign progression validation

Spec: workspace `../documents/my_request/request_model.md`, relative to the frontend repository. [Implementation plan](../superpowers/plans/2026-11-11-19h05-feature-barracks_campaign_progression.md).

Branch: `maxime_a/2026_11_11/19h05_feature_barracks_campaign_progression`.
Base commit: `2d7f0623013aee9ef7895ab580b193bff99dd8fd`.

## Automated checks

Baseline: `pnpm test` had 49 passed, 0 failed, 1 existing optional decoded-SFX signal check skipped. Lint and build passed.

After implementation and review fixes:

- `pnpm test`: 50 passed, 0 failed, 1 existing optional SFX skip (`logs/review-fixes-test.log`, ignored).
- `pnpm lint`: pass, warnings denied.
- `pnpm build`: pass, TypeScript and Vite (`logs/review-fixes-build.log`, ignored).

Commands run from the frontend repository with Node `v26.0.0` and pnpm `10.20.0`. No dependencies added.

## Google Chrome checks

`pnpm test:browser` serves `http://127.0.0.1:5174/`. Final suite `/tests/browser-checks.html?world&run=barracks_final_2` reported **PASS — 15/15 browser scenarios (normal motion)** in Google Chrome.

Scenarios: `services`, `services-integration`, `panel-clarity`, `clinic`, `campaign`, `economy`, `world-map-viewport`, `world-map-cards`, `world-map-navigation`, `world-map`, `menu-flow`, `objectives`, `difficulty`, `tactical-flow`, `missions`.

The services scenario checks 1280×720, 640×360 and 320×480, plus a reduced-motion preference. Existing clinic tests retain four viewport sizes and their original behavior assertions.

The fixture server's virtual `economy-main.ts` transform retained an old `main.ts` during development. Served contents confirmed the stale module; the server was restarted after final source edits. Stale runs are excluded from validation.

## Requirement-to-evidence audit

| Spec criterion | Evidence |
| --- | --- |
| 1. Fixed starters and preserved resume | `player-progress.test.ts`: exact `[3,2,1]` at low/high randomness, stable health and UUIDs after JSON reload. `campaign` and `services-integration`: real New/Continue flow. |
| 2. Ordered persistent unlock | `services`: hidden/unfocusable services before combat, first defeat unlocks barracks before clinic, remembered introduction, immediate reduced-motion display. Model tests cover both outcomes and reset. |
| 3. Distinct stock, exact prices and persistence | Model tests exercise all five prices, three distinct types, sold-state reload and stale-result protection. `services` verifies rendered stock, feedback and no replacement on purchase. |
| 4. Safe purchase and exact funds | Model tests require the complete save unchanged after insufficient funds, then buy every type at exact balance. Browser integration spends exactly 300 on Rifle, Grenade and Cutter. |
| 5. Recruitment and four-unit deployment | Browser integration grows roster to six unique instances, including duplicate types, selects four, blocks a fifth and deploys both Rifle instances. Existing wound/reserve/care assertions remain. |
| 6. Direct isolated Test access | Factory tests require 300 coins, a wounded unit, shared spending and zero campaign storage reads/writes. Browser integration checks both buttons, Test-map continuity, byte-identical campaign save and recovery after a real Test battle. |
| 7. Existing clinic and accessibility | All seven `clinic` groups remain: capacity, last reserve, external updates, stale actions, opaque IDs, denied storage, closing/focus and responsive layouts. `services` covers the equivalent barracks controls. |
| 8. Weighted phases and saved count | `world-map.test.ts` checks literal roll boundaries at counts 0/2, 3/7 and 8/50, plus excluded difficulties. Browser integration checks actual generation at 0,2,3,7,8 and cross-tab 2→3 / 7→8 transitions. |
| 9. Exactly-once results | Campaign snapshot IDs reject stale/duplicate callbacks; practice uses game identity. Unit and browser repeated renders require unchanged wallet, stock and count after settlement. |
| 10. No abandonment and initial restart | Browser checks hidden quit/new-result handlers, guarded New/Test/test-map entries while active, then same token/map/initial health on Continue after reload. Count, rewards and sold stock remain unchanged by restarting. |

Tactical isometric rendering and combat rules are unchanged. Their existing unit checks remain in the full suite, with tactical flow, objectives and missions also exercised in Chrome.

## Independent review

One fresh read-only whole-branch review found two Important issues. Both received failing-then-passing regressions and one fix pass:

1. Test patients did not recover after practice battles. Campaign and practice now share service advancement; completed Test games settle once against private Test state.
2. Cached campaign offers could retain an earlier difficulty tier across tabs. Combat count now keys the cache and is revalidated before choice and launch.

No minor findings were deferred. The full unit suite passes after the fixes.

Decision retained: Test missions do not bypass an active campaign combat. Both Test entries are disabled and guarded until its result; Options and Continue remain available. This means Test access waits for the current combat to finish.

No historical-save migration was added, as requested. [Approved concept and traced marker](../artwork/barracks/README.md) are retained in the repository.

## Visual evidence and integration

- [Desktop world map with the approved black tent marker](../screenshots/barracks-world-map.jpg).
- [Barracks at 320×480, with scrollable stock and visible close controls](../screenshots/barracks-mobile.jpg).
- [Test screen with both direct service entries and its 300-coin wallet](../screenshots/barracks-test-access.jpg).
- [Chrome report for all fifteen browser scenarios](../screenshots/barracks-browser-results.jpg).

The first three captures use the actual application through `tests/services-preview.html`, with isolated Test progression. They are screenshots, not generated mockups. The complete campaign unlock and transactions are exercised separately by the passing integration scenarios.

Latest local `main` remained at the recorded base; merging it into the plan branch reported already up to date. The integrated branch passed `pnpm test` (50 passed, 0 failed, 1 optional skip), `pnpm lint` and `pnpm build`.

The implementation workflow uses one local squash commit into `main`, preserves the plan branch, and repeats `pnpm test`, `pnpm lint` and `pnpm build` on the resulting tree. Final command output is retained in ignored `logs/final-main-*.log`. No remote push, publication or branch deletion.
