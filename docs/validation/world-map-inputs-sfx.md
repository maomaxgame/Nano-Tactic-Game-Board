# World-map inputs and interface SFX verification

## Scope and behavior

Request: workspace `documents/my_request/request_model.md`.
Plan: [2026-11-14-16h17-fix-world_map_inputs_sfx.md](../superpowers/plans/2026-11-14-16h17-fix-world_map_inputs_sfx.md).
Branch: `maxime_a/2026_11_14/16h17_fix_world_map_inputs_sfx`.
Base: `50209ef4ce707fc60e3df8128b8a4920d5eece5b`.

Right-click no longer returns from the world map to main. Outside left/right clicks dismiss the mission card; an exposed enabled mission/service target is activated with the same click. Right-click on the menu-return button only dismisses the card. Left-click and Escape still provide deliberate menu navigation.

The existing SFX player is passed to the world-map factory. Capture plays each enabled button's cue before its handler replaces or disables its DOM node. Existing launch/team/menu-return cues retain their original owners. Hover, focus and programmatic cleanup are silent.

- Confirm: map selection/openers, admission, recruitment, buy/sell, inventory pagination/selection, unit-slot selection and install acceptance.
- Back: X, return/cancel, withdrawal, Escape/right-click dismissal and blank outside-card dismissal.
- An outside click that also activates a control uses only that control's cue.
- Disabled, hidden, closed-confirmation and incompatible upgrade controls do not play validation audio. Incompatible slots remain clickable to explain the reason without installing or consuming anything.

No styles, artwork/projection, audio files, dependencies, save format or economic rules changed. Main-menu/settings/combat audio stays unchanged. The existing world-map BGM gain of 0.65 remains intact.

## Acceptance evidence

[world-map-inputs.html](../../tests/world-map-inputs.html) uses real main code, panel controllers, native dialogs, MP3 elements and Web Audio through the existing fixture. It asserts exact cue arrays and observable action results.

| Requirement | Evidence |
| --- | --- |
| No right-click return to main | Blank map with/without card and right-click menu-return; trusted native input |
| Hover, outside dismissal and target activation | Both mouse buttons on blank space, nested mission content and clinic; inside-card actions preserved |
| X/Escape/return and focus | Exact single-back assertions, native Escape/Space/Enter, existing accessibility scenarios |
| Clinic admission/withdrawal | Confirm/back, payment/refund and patient state; stale admission harmless |
| Barracks recruitment | One confirm, one extra unit and one payment |
| Shop buy/sell | Three upgrade types, sale, exact wallet changes and return cue |
| Group install/cancel | Inventory/slot selection, both page buttons, accept, X/cancel/Escape/right-click, unique install and inventory preservation |
| No duplicate/invalid audio | Nested children, re-rendered buttons, disabled/stale/closed controls, incompatible slots, silent cleanup |
| Audio preferences and BGM | Actual confirm/back playback; disabled effects produce no native playback; zero-volume actions work; retained BGM source and 0.65 gain |
| Return from mission with selection | Real launch/deploy/select/Quit route; one card-close cue and unchanged hidden combat HTML/feedback |
| Other capabilities preserved | All affected existing browser scenarios, full unit suite, lint and build |

## Test-first and independent review

- Input regression failed before changes: right-click without a card returned to main.
- Audio regression failed before wiring: nested mission-button activation produced no confirm.
- Fresh read-only review found the stale combat selection route. A lifecycle regression reproduced `back,back`; the combat click handler now ignores clicks while the map is visible. It passes with one back and unchanged hidden combat state.
- Review found confirmation audio on incompatible `aria-disabled` slots. Regraded as required feedback/accessibility consistency; the regression failed with confirm, then passed with no validation cue while preserving the incompatibility message. Cost of this decision: unavailable selections are quieter; their explanation remains visible.
- No deferred findings or declined-to-judge items.

## Validation

Application toolchain: Node `v26.0.0`, pnpm `10.20.0`.

- Baseline: 53 unit tests passed, 0 failed, 1 existing optional signal-test skip; lint/build passed. Six existing Chrome scenarios passed before implementation.
- Final branch: `pnpm test`, `pnpm lint`, `pnpm build` passed.
- Eleven Chrome scenarios passed: `world-map-inputs`, `world-map`, `world-map-cards`, `world-map-navigation`, `world-map-viewport`, `clinic`, `upgrades`, `economy`, `context-music`, `audio-options`, `music-integration`.
- **64 result groups** passed. The card scenario also covers **44 objective/difficulty/viewport cases**; these are cases, not 44 independent result groups.
- **36 trusted mouse/keyboard/touch assertions** passed. Inspected desktop 1440×1000 and mobile 390×844 screenshots: cards and nested install confirmation remain readable and within their viewports.
- `git diff --check` passed.

Required application commands: `pnpm test`, `pnpm lint`, `pnpm build`, `pnpm test:browser`. The browser server alone is not a pass. From workspace root, the recorded runner reads every scenario's results:

    node documents/validation/request-model/browser-checks.mjs main world-map-inputs world-map world-map-cards world-map-navigation world-map-viewport clinic upgrades economy context-music audio-options music-integration
    node documents/validation/request-model/trusted-checks.mjs

Raw baseline, red/green, branch, post-squash main results and screenshots are retained under workspace `documents/validation/request-model/`. `main-checks.json` records the final main SHA and command exits; `main-browser.json` records post-squash scenario results. The task branch is retained.

## Limits

Browser output stayed muted; no subjective listening assessment. The existing opt-in decoded-SFX signal test remains skipped, matching baseline. No audio assets or mixing algorithms changed.
