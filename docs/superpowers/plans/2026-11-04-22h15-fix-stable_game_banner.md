# Stable game banner implementation plan

> Execute inline with `superpowers:executing-plans`; use browser assertions for the layout regression and the existing test/build commands for regression checks.

**Branch:** `maxime_a/2026_11_04/22h15_fix_stable_game_banner`

**Base commit:** `05aa1ec042cd0a6b869b0306f52d4a80ca6156b6`

**Spec / original request:** `../documents/my_request/request_model.md`, relative to the front-end repository. Updates to the information banner must not move or resize the board. Both screenshot references show the same viewport with and without the attack preview.

**Goal:** Keep the banner boundary, board position and tile size stable during content updates at a fixed viewport size, while retaining readable information, usable controls and normal browser resizing.

**Architecture:** Give the existing HUD a fixed height at each existing responsive breakpoint, capped at half the viewport height for short windows. Contain wrapping information in a keyboard-accessible scrolling region; keep the attack preview, portrait, action buttons and settings outside that region. Preserve the existing map `ResizeObserver`, sizing and panning behavior.

**Tech stack:** Existing TypeScript, CSS, Vite and pnpm 10.20.0; no new dependencies.

## Scope and constraints

- Change `src/style.css` for HUD sizing and overflow, including the existing `620px` breakpoint.
- Change only the `.hud-copy` markup in `src/main.ts` to wrap the scrolling information in `.hud-status`, label and focus that region, and keep the temporary attack preview visible below it.
- Existing callers: `renderMap()` updates the text and `renderAttackPreview()` toggles the preview; neither function needs a behavior change.
- Existing checks: `src/*.test.ts`, `pnpm test`, `pnpm build`. No lint command or browser test runner is installed.
- No changes to game rules, text generation, map sizing algorithms, assets, fixtures, exports, configuration or dependencies.
- Preserve visual styling, live status announcements, board hit targets, scrolling, dragging and keyboard navigation.
- Work in the clean existing checkout on the dedicated branch. Use local Git only; retain the branch after the authorized squash merge.

## Evidence and decisions

- Baseline: `pnpm test` passes all 6 test files.
- Browser reproduction at `952 × 788`: showing `2 damage · HP 10 → 8` changes HUD height from `120.28px` to `150.48px` and board top from `218.64px` to `248.73px`. The assertion that banner height stays unchanged fails.
- Cause: `.hud` takes its height from content; `#attack-preview[hidden]` is removed from layout. `.map-area` takes the remaining height, and its `ResizeObserver` invokes `fitMap()`.
- Implementation choice: reserve `168px` for the desktop HUD and `260px` at widths up to `620px`, capped at `50dvh`; scroll information that exceeds the available space. Use a bounded first mobile grid row and a separate action row.
- No unresolved product decisions. Exact header heights are implementation choices, not user-specified dimensions.

## Review focus

- Preview appears and disappears without moving the board.
- Longer feedback and selection text wrap without changing HUD height.
- Narrow screens and short windows retain accessible information and controls.
- Keyboard focus can reach and scroll overflowing information.
- Browser resizing still refits the map; board clicks, movement and turns still work.

## Task 1: Stabilize and verify the HUD

- [x] Inspect screenshots, relevant CSS, all banner update paths and map sizing callers.
- [x] Run baseline `pnpm test` and reproduce the failure with browser geometry assertions before production edits.
- [x] Commit this plan before implementation.
- [x] Fix HUD sizing and scrolling in `src/style.css`; add `tabindex="0"`, `role="region"` and an accessible name to `.hud-status` in `src/main.ts`, with the preview outside the scrolling region.
- [x] Repeat the browser assertion with an actual nonempty attack preview; compare HUD, map-area, board and tile bounds before, during and after the preview.
- [x] Exercise selection changes, an attack and its temporary effect clearing, an enemy turn, and board clicks. Verify content changes keep the layout stable, allowing intentional map panning during enemy actions.
- [x] Check desktop and narrow viewports, wrapped feedback, scrolling information, keyboard access, settings and action buttons. Resize the viewport and confirm tile sizing responds.
- [x] Run `pnpm test`, `pnpm build` and `git diff --check`; expected: exit 0, all 6 test files pass, production build succeeds, no whitespace errors.
- [x] Record browser evidence and any limitations here and review the final diff. Commit only this task's changes.

Integration procedure after the implementation commit: merge latest local `main` into the plan branch, rerun required checks, squash merge locally into `main`, and verify resulting `main` with the same checks. Keep the plan branch. Git history and the final command results provide the integration evidence.

## Execution record

- Plan prepared from the current clean local `main`; no unrelated work present.
- Pre-flight: one task, no shared interfaces or new program logic. Browser assertions cover the CSS behavior directly; no test framework or source-text assertion is added.
- Independent review identified two important edge cases. Browser assertions reproduced both before correction: a `320 × 240` viewport had zero map height, and a long-content attack preview extended to `293.66px` below the information viewport ending at `203px`.
- Ruling: cap HUD height at `50dvh` and put the attack preview outside the scrolling text region. This preserves the map in short windows and keeps transient feedback visible without changing game interaction logic. Cost: the text region needs scrolling sooner in short windows.
- Final: both review findings fixed with browser assertions that failed before the fixes and passed afterward. No deferred minor findings; existing map logic was left intact and exercised through resizing, clicks and turns.
- Final browser checks in Chrome: HUD, map-area, board and tile bounds remain identical before, during and after a nonempty attack preview at `320 × 240`, `620 × 480`, `621 × 480` and `1440 × 900`. HUD heights are respectively `120`, `240`, `168` and `168px`.
- Short-window proof: map height remains `120px` at `320 × 240`; the preview ends at `63px`, inside its `55px` information column starting at `8px`. Long information scrolls independently, with a real Arrow Down key moving it `40px` in a `55px` region containing `257px` of text. Settings remain inside the viewport.
- Responsive proof: tile size changes from `28px` on the small viewports to `52px` at `1440 × 900`. No document horizontal overflow on the checked viewports; the existing map's own scrolling is retained.
- Gameplay proof: an attack reduces the intended enemy from `10` to `8 HP`, the temporary `−2` effect clears without a layout change, and friendly/enemy selections remain stable. All `50` geometry samples during the enemy turn match, ending at player turn `2/8`. Physical pointer clicks select the close-combat unit at row 4, column 3 and move it to row 4, column 4.
- Validation: `pnpm test` passes all 6 test files, `pnpm build` succeeds, and `git diff --check` succeeds on the final source changes.
- Limitations: no configured lint command or automated browser runner. Browser assertions and pointer/keyboard checks were performed in Chrome with emulated viewport sizes; physical phones and other browsers were not tested.
