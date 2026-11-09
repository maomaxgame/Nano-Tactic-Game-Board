# Asset size and menu preloading implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Reduce oversized graphical downloads and start every image, sound effect and music download in parallel from the main menu.

**Architecture:** Keep sprite dimensions and renderer geometry unchanged. Reuse the existing image readiness promise and audio controllers; separate audio preloading from gesture-gated playback.

**Tech stack:** Existing TypeScript, Vite, native browser media and installed image encoders. No new dependency.

**Spec:** `../../../../documents/my_request/request_model.md` and the user's requirement to preload all assets and audio in parallel in the main menu.

## Constraints and review focus

- Preserve alpha, frame layout, alignment, animation timing, isometric projection and existing controls.
- Load audio silently; autoplay still requires user activation.
- Reuse in-flight downloads, tolerate unavailable audio, and retry failed music downloads on activation.
- Keep the menu usable while requests are pending; avoid introducing a blocking loading screen.
- Verify browser decoding, sprites, zoom extremes and reduced motion in Google Chrome.

## Tasks

- [x] Record asset sizes and establish `pnpm test`, `pnpm lint`, `pnpm build` baseline.
- [x] Add focused failing tests for silent SFX/music preloading, shared pending music downloads, failure recovery, and menu parallelism.
- [x] Add `SoundEffects.preload(): boolean` and `BattleMusic.preload(): Promise<void>`; reuse them during unlock/playback.
- [x] Start both audio preloads and all image decodes at application startup, while the mission picker is open.
- [x] Compare lossless and high-quality candidates; retain smaller images with unchanged dimensions and alpha. Update runtime and fixture URLs if format changes.
- [x] Run focused and full checks, inspect relevant Chrome fixtures, and record savings and limitations.

## Outcome

Seven images reduced by 81.12%; all graphical assets total 3,468,003 bytes. Dimensions and every alpha value are unchanged. Menu preloading, automated checks and Chrome scenarios passed, with one pre-existing reduced-motion authored-fixture failure reproduced on intact HEAD and documented in `../../../../documents/validation/asset-compression/report.md`. No deployment or remote load-time claim.
