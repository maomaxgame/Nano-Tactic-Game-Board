# GitHub Pages deployment implementation plan

> Execute with superpowers:executing-plans, using focused integration tests before implementation.

**Goal:** `pnpm run deploy` builds the latest committed local `main` and pushes only an independent, build-only `deploy` branch (explicit command approved by user; see execution record).

**Branch:** `maxime_a/2026_11_06/01h32_feature_deploy_pages`

**Base commit:** `4d6471da9a36976fe012e914847239f7afba4efe`

**Spec / original request:** `../../../../documents/my_request/request_model.md` (workspace request: “déployer le build de main sur GitHub Pages”). All eight expected behaviors and the remote, publication, commit and validation rules apply.

**Architecture:** Use a dependency-free Node script and Git plumbing. Archive the captured `refs/heads/main` commit into a private temporary directory inside the repository's Git directory, install locked dependencies, and run `pnpm build --base=/Nano-Tactic-Game-Board/`. Copy only `dist/` contents to `docs/`, create a tree with an isolated index, and use `commit-tree` / compare-and-swap `update-ref` to create or extend `deploy` without checking it out. Always run the explicit, non-force, tag-disabled push, including when the tree is unchanged.

**Tech stack:** Existing Node >=22.12.0, pnpm 10.20.0, Git, tar, Vite; Node's built-in test runner. No new dependencies.

## Scope and constraints

- Add `scripts/deploy.mjs`, adjacent `scripts/deploy.test.mjs`, `package.json` commands, and French `docs/deployment.md`.
- Reuse existing `pnpm lint`, `pnpm test`, `pnpm build`; add deployment integration tests to `pnpm test` and expose `test:deploy`.
- Preserve the current branch, tracked files, index, untracked files and unrelated local history. Do not stash, reset, clean, or switch branches in the script.
- Never push anything except `refs/heads/deploy:refs/heads/deploy`; no force push, automatic tags, global push or development history. Initial deploy commit has no parents; later commits have only previous deploy as parent.
- Exact configured origin URL: `git@github-maomax:maomaxgame/Nano-Tactic-Game-Board.git`. Add it once during setup if absent; reject conflicting origin, multiple URLs, or conflicting push URLs. Do not change SSH configuration.
- No game changes, GitHub Actions workflow, new package, source publication, or Pages settings automation.
- Keep configured author/committer identity; short attribution-free commit messages for plan, implementation, squash and generated deployment commits.

## Assumptions and review focus

- The specification already fixes behavior; implementation choices above need no extra product decisions. Work in the clean existing checkout; no extra implementation worktree necessary.
- Build isolation uses an archive instead of a linked worktree: no shared checkout metadata or cleanup of existing user files.
- A valid lockfile and usable configured Git identity are prerequisites. Installation/build errors must precede any deployment ref change.
- Tests retain the exact origin URL and use repository-local `url.*.insteadOf` to redirect transport into disposable local bare repositories. Production has no test flag or alternate publish target.
- Guard extra push destinations; cover unborn/missing main, independent history, dirty index, untracked files and execution from another branch.
- Compare-and-swap the deploy ref to reject concurrent local updates; reject deploy checked out in any worktree so published ref changes cannot stale a user's checkout.
- Push failure leaves a recoverable local deploy commit and exits nonzero. An identical retry still pushes that commit. A remote with unrelated deploy history rejects normally; never force it.

## Ordered tasks

### 1. Deployment contract and implementation

- [x] Create adjacent integration tests using real temporary Git repositories inside the workspace, deterministic fixture builds and actual local Git pushes. Assert initial orphan tree contains only `docs/index.html` and built assets; updated builds replace obsolete files; identical builds create no commit; existing deploy history remains linear.
- [x] Assert main snapshot wins over committed branch-only files and staged/unstaged/untracked changes. Snapshot branch, HEAD, binary index diff and working files before/after success and failure.
- [x] Assert missing main, absent/wrong/multiple origin URLs, wrong push URL, build failure and rejected push fail explicitly. Check deploy ref is untouched before a successful build. Assert retry after push rejection publishes unchanged local commit.
- [x] Configure fixture `push.followTags=true`, a default push refspec for main and an annotated tag; assert remote has only `refs/heads/deploy`. Assert generated commit message and identity, and no main ancestry.
- [x] Run `node --test scripts/deploy.test.mjs`; confirm failure because deployment command is absent.
- [x] Implement the single script and package commands, making the above contracts pass. Use `pnpm install --frozen-lockfile` followed by deployment-specific Vite base argument; validate `dist/index.html` before tree creation. Clean only the script's own temporary directory in `finally`.
- [x] Run `pnpm test:deploy`, `pnpm lint`, `pnpm test`, `pnpm build`.

### 2. Documentation, real build and integration

- [x] Document in French: install prerequisites, exact origin add/check commands, `pnpm deploy`, isolated main semantics, retry on push failure, local-only sources, generated branch layout, explicit publication command, and one-time GitHub Pages Settings > Pages > Deploy from a branch > deploy > /docs > Save. Link the requested GitHub reference.
- [x] Add origin if absent with `git remote add origin git@github-maomax:maomaxgame/Nano-Tactic-Game-Board.git`; never replace it.
- [x] Run a real archived-main production build with local transport only; serve its published `docs/` at `/Nano-Tactic-Game-Board/` and inspect it in Google Chrome. Confirm app, styles, sprites and sound resources load under that prefix.
- [x] Review whole diff against request and integration test coverage. Record actual verification results below; commit implementation on the exact plan branch.
- [x] Merge latest local main into plan branch, rerun affected checks if it advanced; squash locally into main using `feat: add GitHub Pages deployment`. Keep plan branch. Run `pnpm lint`, `pnpm test`, `pnpm build` on resulting main; no development branch pushes.

## Acceptance evidence

The deployment integration suite must prove every publication invariant above using a temporary local remote. Chrome must demonstrate the real production bundle and assets work below the repository prefix. Final report in French includes changed files, usage, validations, local squash SHA and one-time Pages configuration. Report any unavailable remote publication separately; never claim GitHub Pages is live merely because Git push succeeded.

## Execution record

- Planning: clean checkout on local main, no origin; Node v26.0.0 and pnpm 10.20.0 available. Existing lint and automated game tests are present despite older AGENTS guidance.
- Ruling: explicit user instruction to plan and implement authorizes continuous execution and local squash merge; no intermediate approval gate.
- User decision: keep pnpm 10.20.0 and use `pnpm run deploy`. Actual `pnpm deploy` produced `ERR_PNPM_CANNOT_DEPLOY` because the built-in command takes precedence in pnpm 10. The user selected the explicit script invocation over upgrading pnpm. All command references below/above to `pnpm deploy` are superseded by `pnpm run deploy`.
- Task 1: initial red run failed for missing `scripts/deploy.mjs`; first green run passed all 10 Git integration cases. Baseline lint, 12 game test modules and production build passed.
- Review fixes, each reproduced RED then GREEN: reject existing deploy histories connected to main or containing older source trees; preserve the exact validated deploy ref through push using Git's exclusive ref lock; reject an identical-build ref race. Fixture tests now support missing Git identity using a fallback only inside temporary repositories.
- Isolation refinement, reproduced RED then GREEN: pnpm searched parent workspace manifests inside the temporary archive. Use `--ignore-workspace` for install/build in this single-package project so another checkout's workspace settings cannot affect the snapshot.
- Production evidence: archive of main `4d6471da9a36976fe012e914847239f7afba4efe` built successfully with real locked dependencies; local bare remote contains only deploy, root commit `68185ac58ca212e43891b9d03b8b55785275ddab`, root tree only docs. Initial sandbox install failed DNS; retry with network permission passed without adding dependencies.
- Chrome evidence: served published docs at `http://127.0.0.1:5175/Nano-Tactic-Game-Board/`; rendered board, terrain and both sprite atlases; selecting a friendly Grenade worked. HTTP 200 for entry, JS, CSS, all 3 PNGs and all 10 MP3s below the prefix. Chrome's unrelated default `/favicon.ico` request returned 404 (no favicon exists in the source project).
- Origin configured once with the exact requested SSH alias. Tests and real-build validation use local transports only; no GitHub push or Pages settings change performed during implementation.

- Task 1 complete: final `pnpm lint`, `pnpm test` (31/31: 19 deployment integration cases and 12 game test modules), `pnpm build`, both Node syntax checks and `git diff --check` passed. SIGINT/SIGTERM cancellation regression tests passed after failing against the synchronous push implementation.
- Task 2 validation complete: final script repeated the real archived-main build and identical-content push to the local bare remote successfully; no new deploy commit. Independent reviewer confirmed history, ref-lock, isolation and signal-cleanup fixes.
- Supplementary type-aware lint of `.mjs` files is outside the existing browser-only TypeScript configuration and cannot resolve Node types; it was not added as a gate or dependency. The configured `pnpm lint` gate passes; Node syntax checks and runtime integration cover the scripts.
- Integration: local main was unchanged from the recorded base; plan branch integrated it cleanly, and the completed plan plus implementation are included in this local squash. Final main checks run immediately after the squash commit. Plan branch retained; no development refs pushed.
