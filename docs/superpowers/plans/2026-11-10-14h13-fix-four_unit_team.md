# Four-class team implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan in the current session. The user requested implementation and the existing local integration workflow.

**Goal:** Require exactly four different playable classes in Test missions.

**Architecture:** Update the existing team-size limit and its visible count in `src/main.ts`. Keep draft and committed teams separate, and retain the existing mission generation, deployment, restart, resize, audio and isometric display.

**Tech stack:** TypeScript, Vite, existing DOM/CSS and browser fixtures; no new dependencies or artwork.

**Spec:** Workspace `documents/my_request/request_model.md`; workflows `readme_flow_plan.md` and `readme_flow_implement.md`.

**Branch:** `maxime_a/2026_11_10/14h13_fix_four_unit_team`

**Base commit:** `395eaae57e9b53d6e07d85f6269a9510b71f7e24`

## Original request

> Équipe : on ne peut pas autoriser plusieurs unités de même classe → quatre classes différentes.

The current request file is updated to four classes. The previous main-menu plan records the earlier three-class request and remains historical.

## Scope and acceptance

- From the existing five playable classes, select exactly four distinct classes. Starting with fewer than four is disabled; a fifth selection is unavailable; a selected class can be deselected and replaced.
- Show the four-class instruction and an accurate accessible selection count. Deploy precisely the chosen classes; objective civilians and escort units remain separate.
- Restart with a new random map or resize using the same committed four classes and objective. Cancelling a different or incomplete draft must not change the current team.
- Preserve all other menu, mission, audio, map, accessibility and responsive behavior. Do not change objective-specific civilian counts or legacy fixtures that are unrelated to the Test team size.
- Work only in the supplied workspace, use local Git only, preserve unrelated changes, and retain the plan branch after local squash integration.

## Files and checks

- Modify `src/main.ts`, `tests/menu-flow.html`, `tests/objectives.html`, and `tests/objective-visibility.html`. Update the workspace request file outside the front-end Git repository.
- Reuse the existing browser fixtures and assertions. Keep all mission, audio, keyboard, responsive and cancellation checks; update only team-size expectations and their selected IDs.
- Baseline and final checks from the front-end repository: `pnpm test`, `pnpm lint`, `pnpm build`, and `pnpm test:browser`; open `tests/menu-flow.html`, `tests/objectives.html`, `tests/objective-visibility.html`, and `tests/deployment.html` in Google Chrome and verify their reported results.

## Task 1: Four distinct classes

**Interfaces:** `selectedTeam` remains the editable draft; `missionTeam` remains the committed team. Use one four-unit limit for the counter, selection guard, launch validation and deployment filtering.

- [ ] Change the browser regression first: with three classes selected, launching remains disabled; selecting a fourth enables it; selecting a fifth has no effect; deselecting and replacing a class works. Assert four chosen IDs at deployment, restart and resize, including objective-specific civilians, and preserve cancellation tests for a changed four-class draft and an incomplete draft.
- [ ] Run `tests/menu-flow.html` in Chrome and observe failure because the current game allows only three classes.
- [ ] Make the narrowest production change to use four classes and update the visible instruction/count. Adapt the existing objective fixtures to select four classes while retaining their existing gameplay and visual assertions.
- [ ] Run `tests/menu-flow.html`, `tests/objectives.html`, `tests/objective-visibility.html`, and `tests/deployment.html` in Chrome; each must report success. Run `pnpm test`, `pnpm lint`, and `pnpm build`.
- [ ] Commit the implementation, integrate the latest local `main`, rerun required checks, squash into local `main` with `fix: require four unit classes`, and verify `main`. Keep the plan branch.
