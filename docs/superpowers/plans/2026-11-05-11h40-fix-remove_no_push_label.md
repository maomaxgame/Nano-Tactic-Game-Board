# Remove redundant NO PUSH preview text

**Branch:** `maxime_a/2026_11_05/11h40_fix_remove_no_push_label`

**Base commit:** `e5ceabff3f0f049c6fee9e6a680eee36e8eae936`

**Request:** Do not display `NO PUSH` when targeting another unit; the visuals already communicate displacement.

**Scope:** Change the damage-only target mark in `src/interaction.ts` to show only expected HP loss. Preserve positive push hints, destination/blocked/death markers, accessible forecast text and combat rules. The existing `renderAttackPreview` caller and tests need no interface changes; no fixtures, configuration or dependencies change. No unresolved decisions.

## Steps

- [x] Remove the redundant label without leaving an empty second line.
- [x] Run `pnpm test`, `pnpm build`, and `git diff --check`; inspect all three preview outcomes and the ranged target in Google Chrome. No standalone lint command exists. No new test is needed for this trivial copy change.
- [x] Commit on this branch, integrate latest local `main`, squash merge locally, and verify the resulting main. Keep the branch.

## Evidence

- `pnpm test`: all 7 test files pass; `pnpm build` and `git diff --check` pass.
- Shared preview outputs inspected: ranged target `−3 HP`; melee target `−4 HP` with `+ PUSH`; Pusher still reports `PUSH` and `0 DIRECT`, with destination markers intact.
- Google Chrome: selected the medium-range unit, focused its target and opened the readable forecast with P. Visually confirmed a single `−3 HP` badge and no `NO PUSH` label.

- Independent read-only review approved the one-line change. Latest local main integrated without conflicts; full tests, build and staged whitespace checks pass on the squashed main tree. Final committed main is checked again.
