# Pusher artwork correction

**Branch:** `maxime_a/2026_11_05/11h29_fix_pusher_art`

**Base commit:** `c3b0532911b76f0fb53ccf611bc267e3a8a0c399`

**Request:** The large arrow icon covers the Pusher in the board and selection portrait. Replace it with an elegant visual that distinguishes unit types. Reference: workspace `documents/my_request/Capture d’écran 2026-11-05 à 11.22.16.png`.

**Design choice:** A dedicated shield-bearing soldier in the existing pixel-art style. The shield and sturdy silhouette identify pushing; existing blue/red uniforms identify teams. Preserve the original atlas and other classes' equipment.

**Scope:** New transparent two-frame `src/assets/pusher-sprites.png`, the two `.piece-unit-3` CSS rules in `src/style.css`, artwork provenance in `docs/artwork-prompts.md`, and the Pusher description in `docs/game-rules.md`. The map and selection portrait already consume the same unit/team classes; no TypeScript, combat rules, statistics, controls or dependencies need changing.

**Assumptions:** Shield design is an implementation choice. Equal blue/red square frames allow CSS to reuse the asset for both teams. Existing HTML browser checks remain applicable. No unresolved decisions block this visual correction.

## Steps

- [x] Save and inspect the generated transparent sprite sheet inside the project; record the built-in generation prompt and reference asset.
- [x] Replace copied melee art and the large `::after` badge with the correct sprite frame. Check sizing, baseline and portrait cropping; update the description.
- [x] Run `pnpm test`, `pnpm build`, and `git diff --check`. No standalone linter exists; this reversible artwork/CSS change needs visual checks rather than new implementation-mirroring tests.
- [x] Verify in Google Chrome: playable Pusher, selection portrait, both team frames, and small/default/large tile sizes. Capture the final in-game appearance.
- [x] Review the small diff, commit on the plan branch, integrate latest local `main`, squash merge locally and rerun tests/build. Preserve the branch.

## Acceptance

- No arrow badge covers the Pusher or its portrait.
- Shield soldier is recognizable at normal and small map sizes, with no clipping or opaque background.
- Both teams retain their established colors; melee and rifle units retain their original art.
- Gameplay regression tests, production build and Chrome visual checks pass. Final asset and in-game screenshot are committed.

## Validation evidence

- Built-in image generation used the existing atlas as style reference; new asset is 1774 × 887 RGBA PNG, two equal square team frames. Exact prompt recorded in `docs/artwork-prompts.md`.
- CSS now consumes the shield soldier and omits the pseudo-element arrow badge. The existing map/portrait class flow needs no TypeScript changes.
- `pnpm test`: 7 files pass; `pnpm build` and `git diff --check`: pass.
- Google Chrome: inspected all four classes in both team colors at 28, 48 and 72 CSS pixels; inspected blue/red portraits and the actual playable Pusher's selection portrait. No opaque rectangle, badge, clipping or wrong team frame observed.
- Captures: [in game](../../screenshots/pusher-shield-in-game.jpg), [class comparison](../../screenshots/pusher-silhouette-review.jpg).
- Existing unit atlas and all gameplay code unchanged. No new automated test was added for the two CSS declarations; visual checks cover the rendered change.

- Independent read-only review: approved; team frames, portrait cascade, parent animation transforms and asset alignment checked. No material findings or deferred changes.
- Latest local main integrated without conflicts. Squashed main working tree passes the full test suite, build and staged whitespace checks; final committed result is verified again.
