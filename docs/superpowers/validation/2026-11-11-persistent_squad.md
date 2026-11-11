# Persistent squad validation — 2026-11-11

Plan: `docs/superpowers/plans/2026-11-11-15h00-feature-persistent_squad.md`.
Spec: `../documents/my_request/request_model.md`, all eight sections and prior user clarifications.
Base: `8af4dd75bed27e70ba2a67e6b1335531e813ad90`.
Implementation branch: `maxime_a/2026_11_11/15h00_feature_persistent_squad`.

## Baseline

- `pnpm test`: 49 pass, 0 failures, 1 optional decoded-audio signal check skipped (50 Node test entries; source files contain multiple assertions).
- `pnpm lint` and `pnpm build`: pass.
- Google Chrome `/tests/economy.html`: PASS, 4 groups before implementation.

## Requirement evidence

| Requirement | Evidence |
| --- | --- |
| 3 random distinct playable types, full PV, 0 coins, stable instance IDs | `player-progress.test.ts`: seeded first/last-pool draws, uniqueness, full PV and exact JSON reload. `campaign.html`: new-game ownership and balance. |
| Continue first only for active campaign; menu first on load | `campaign.html`: absent/legacy, active, interrupted mission and terminal reload states. |
| New-game exact warning; cancel/close changes nothing; explicit reset only | `campaign.html`: byte-identical saved record before confirmation, cancellation and Escape; new IDs and zero coins after confirmation. `economy.html`: preferences/foreign storage preserved. |
| Only owned units, one instance once, 1–4 selected, no free fourth unit | Model rejects empty, duplicate, foreign and five-unit selection; accepts owned 1 and 4. Chrome covers initial 3 cards, empty lock, 1/2/3 launch and synthetic five-owned-unit fixture limited to 4. |
| Miniatures, names, current/max PV, explicit selected mark, keyboard | Existing sprite atlas classes reused. Chrome card assertions, Return-key selection, desktop screenshot inspected, 360 × 740 card bounds checked. Test picker retains five classes and four-class selection. |
| Exact selected deployment and persistent wounds | Model and Chrome verify stable `rosterId`, actual deployment clicks, `2 / 5 PV` in next card and next mission, reserves unchanged. |
| Permanent death on victory/defeat; reserves versus total loss | Model tests both outcomes and last reserve. Chrome verifies removed unit, reserve continuation, automatic menu on total loss, hidden Continue and terminal reload. |
| Civilians cannot sustain a campaign after all soldiers die | Focused actual-engine regression: living protected civilians, no deployed soldiers, enemy turn resolves defeat; unused owned reserves remain available. Campaign flag leaves Test combat rules intact. |
| No abandon or map-regeneration bypass; useful settings retained | Chrome attempts hidden Quit handler and size-form submission without changing mission. Existing deployment/menu fixtures cover Test resize/restart, audio options and quit. |
| Restart/F5/Continue restores initial mission and PV | Immutable snapshot and JSON identity tests; Chrome same map, initial health and token, menu before Continue, no completed snapshot after result. |
| Persist result before animation/bilan; no resurrection or double payout | Chrome immediate result during arrivals followed by reload; repeated result renders; model stale instances/tokens, reset token rejection and completed snapshot consumption. |
| Legacy reset once; new saves persist; unavailable storage remains playable | Version 1 rejected without corruption warning. Current format preserves units/coins. Model null/denied/quota storage and Chrome denied-storage warning/memory gains. |
| Corrupt saves rejected with visible warning | Persisted building-target and escort-field deletion regressions; malformed records rejected, marked corrupt, not rewritten on load. Chrome main-menu warning with malformed JSON. |
| Exact 12 small-squad bonus amounts | `economy.test.ts` literal matrix, zero payout on loss/interruption, unchanged 21 base reward combinations. Hard 2-unit victory with 1 survivor pays base 65 + bonus 10. Selection and result show separate bonus. |
| Test scenarios never mutate campaign | Chrome compares complete saved bytes across Test selection and victory; mode Test keeps its original controls. |
| Isometric map, flat panels, existing information/accessibility | Rendering/projection unchanged; deployment/mission/objective/menu regressions and Chrome desktop inspection. |
| Clinic/recruitment excluded | No clinic, barracks, healing-between-missions or recruitment interface added. Initial roster remains at most 3 until separate recruitment work. |

## Automated checks

Focused RED → GREEN observed for initial roster, hard two-unit bonus, soldierless civilian campaign, missing required objective fields, and corrupt-save warning.

Required commands: `pnpm test`, `pnpm lint`, `pnpm build`.
After the review fixes: pnpm test 49 pass / 0 fail / 1 optional skip; pnpm lint and pnpm build pass. After the local squash on main: pnpm test again reports 49 pass / 0 fail / 1 optional skip; pnpm lint and pnpm build pass. Chrome campaign (8 groups) and economy (4 groups) pass again on the integrated source tree. No runtime files changed after these checks.

## Google Chrome checks

- Campaign: PASS — 8 groups, including corrupt-save warning, pre-animation settlement and four-unit maximum.
- Economy: PASS — 4 groups / all 21 objective-difficulty base payouts.
- Deployment: PASS — 7 groups.
- Missions: PASS — 10 groups.
- Main menu: PASS — 8 groups.
- Slow world-map navigation: PASS — 3 groups.
- Objectives: PASS — 20 groups, normal motion, including seven objectives, waves, escort, keyboard and mobile/isometric behavior.

The fixture server alone was not treated as a pass. Actual Chrome results were read. Vite cached the derived fixture main module across edits; restarting the local fixture server cleared the obsolete module before final runs.

## Independent review

One read-only whole-branch review (GPT-6.1 Terra, xhigh), base through `4acd1a9`.
Two Important findings, both accepted for the single fix pass:

1. Require objective-specific snapshot fields; a missing assault target must not become an immediate paid victory.
2. Distinguish corrupt data from absent/legacy saves and display a main-menu warning.

No Critical, Minor or declined-to-judge findings. Regression failures were observed before fixes; focused tests, full suite, lint/build and Chrome campaign/economy checks pass after fixes. No gameplay rulings or deferred minors.

## Limits

- Optional decoded-audio signal test remains skipped by default, as at baseline; audio files were not changed.
- Denied/quota-limited browser storage supports in-memory play and displays a warning; closing such a page loses that unsaved progression.
- No deployment, remote Git operation, new artwork or dependency. Chrome screenshots were inspected in-session; no screenshot artifact was saved.

## Integration

Latest local main was unchanged from the recorded base; merging it into the plan branch reported Already up to date. Implementation and plan were squash-merged locally into main. The plan branch is retained. Final documentation records verification of the identical runtime source tree; no remote or deployment action was taken.
