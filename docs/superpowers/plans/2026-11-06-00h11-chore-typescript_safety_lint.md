# TypeScript safety linting implementation plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task. The user explicitly requested planning and implementation together.

**Goal:** Add a non-mutating `pnpm lint` command that checks TypeScript source and tests for unsafe patterns, with zero tolerated warnings.

**Architecture:** Use Oxlint's maintained correctness category and its native TypeScript-aware engine, adding the requested unsafe-value and promise checks when not already enabled. Keep the current TypeScript compiler, tests, build, and application behavior.

**Tech stack:** TypeScript 7.0.2, Vite 8.3.5, pnpm, Oxlint 1.91.0, oxlint-tsgolint 7.0.2006, existing assert-based tests and Chrome browser fixtures.

**Spec:** `../../../../documents/my_request/request_model.md` (relative to this plan).

**Branch:** `maxime_a/2026_11_06/00h11_chore_typescript_safety_lint`

**Base commit:** `b0cc9dc775427caa9d4f8daba5d7efe73e11958c`

## Request and decisions

Original request: configure a minimal, maintainable linter to catch unsafe TypeScript patterns and common bugs. The full request adds typed checks, source/test coverage, generated-file exclusions, a failing exit status for errors or warnings, minimal source corrections, documentation, and successful lint/test/build commands.

- No existing lint setup is present. Baseline `pnpm test` passes all 11 test files; `pnpm build` passes.
- Installed Node.js is 24.3.0 and pnpm is 10.23.0; the manifest declares pnpm 10.20.0. Do not change the package-manager declaration.
- ESLint/typescript-eslint is a preference in the request, subject to compatibility. The registry reports typescript-eslint 8.72.1 supports TypeScript `>=4.8.4 <6.1.0`, excluding this project's 7.0.2. Do not install an unsupported parser or downgrade the compiler.
- Select Oxlint instead: its supported Node.js range matches Vite's, and the stable tsgolint 7.0.2xxx engine tracks TypeScript 7.0.2. See [typescript-eslint compatibility](https://typescript-eslint.io/users/dependency-versions/) and [Oxlint type-aware stability and versioning](https://oxc.rs/blog/2026-07-22-type-aware-linting-stable.html).
- Use `.oxlintrc.json`, Oxlint's native configuration format. Use the maintained correctness category as the baseline, without stylistic categories or a custom rule inventory.
- No blocking decisions remain. Determine exact necessary source corrections from actual diagnostics.

## Global constraints

- Work only in the nano-tactic-board-game workspace; use local Git only.
- Preserve unrelated work and existing code style. No formatter, hooks, CI changes, new test framework, unrelated refactors, or broad strict-mode migration.
- Keep unsafe-value and promise checks enabled. No blanket suppressions or `any` substitutions to silence diagnostics.
- Include `src/**/*.ts`, including existing tests. Use browser globals for production source and Node.js globals for Node-run tests. The JavaScript browser-fixture server is outside this TypeScript lint task.
- Ignore `node_modules/`, `dist/`, and `.test-dist/` explicitly.
- Keep the branch after the authorized local squash merge into `main`.

## Review focus

- A new unsafe assignment, call, member access, argument, or return must fail lint, including when `any` comes from a library signature.
- Floating promises and async callbacks passed to void-returning APIs must fail lint; properly handled promises must pass.
- Unsafe code in a `*.test.ts` file must be checked rather than silently ignored.
- Browser and Node.js environments must be separated; generated and dependency files must not contribute diagnostics.
- Lint must not rewrite files, and a warning alone must cause a failing exit status.

## Task 1: Configure and prove the lint check

**Files:** Create `.oxlintrc.json`; modify `package.json`, `pnpm-lock.yaml`, and `docs/game-rules.md` (existing Verification section). Correct only source/test files identified by lint diagnostics. No application API or exports are planned to change.

- [x] Run `pnpm lint` before adding the script and confirm that the command is missing.
- [x] Install compatible, pinned development versions of `oxlint` and `oxlint-tsgolint`; update the lockfile with pnpm.
- [x] Configure the maintained correctness baseline, typed safety rules, source/test environments, and explicit generated/dependency ignores. Add `pnpm lint` with warning rejection and no fix flag.
- [x] Capture lint diagnostics before correcting source. Read affected functions and callers; make the smallest behavior-preserving fixes. Existing regression tests cover preserved behavior; add a focused check only if a correction changes nontrivial logic.
- [x] Use temporary positive and negative TypeScript examples to assert unsafe-value, floating/misused-promise, test-file, environment, ignore, non-mutation, and warning-exit behavior. Check named rule diagnostics, not merely a generic failure. Remove all probes before final lint/build.
- [x] Document the lint command, compatibility decision, covered checks, and limits in `docs/game-rules.md`.
- [x] Run `pnpm lint`, `pnpm test`, and `pnpm build`; expect zero lint diagnostics, all 11 existing test files passing, and a successful production build.
- [x] If application code changes, run the relevant existing browser fixtures in Google Chrome and inspect errors/results.
- [x] Review the complete diff with one fresh reviewer, resolve substantive findings, and commit the implementation on this branch.

## Task 2: Integrate and verify

- [x] Merge the latest local `main` into the recorded branch; preserve both sides' intent if it advanced and repeat affected checks.
- [x] Squash merge the plan and implementation into local `main` with `chore: add TypeScript safety linting`.
- [x] Run `pnpm lint`, `pnpm test`, and `pnpm build` on resulting `main`; inspect Git status and record commit SHA and any remaining limitations.

## Acceptance evidence

| Requirement | Observed evidence |
| --- | --- |
| Compatible dependencies | Registry and installed package metadata: Oxlint 1.91.0 supports Node `^20.19.0 \|\| >=22.12.0`; oxlint-tsgolint 7.0.2006 tracks the existing TypeScript 7.0.2. Compiler and package-manager declarations unchanged. |
| Existing violations corrected | Five initial diagnostics in four files: unknown error messages are explicitly stringified; a mission assertion retains the typed spawn count instead of reparsing JSON; a numeric sort has a comparator; the void DOM listener handles and logs the async end-turn rejection. |
| Type-aware checks | Temporary probes in both source and `*.test.ts` each produced the named diagnostics for explicit `any`, unsafe assignment/call/member access/argument/return, floating promises, and misused promises. Narrowed `unknown` and handled promises passed. |
| Warning rejection | A temporary warning-only `no-debugger` probe made `pnpm lint -W no-debugger --format json` exit 1 with warning diagnostics and no errors. |
| Environments | Review found that environment declarations needed an enabled `no-undef` rule to reject wrong-environment globals. The revised regression failed before that rule was added; the unmodified `pnpm lint` then accepted `document` in browser source and `process` in Node tests, and rejected the opposite environment's globals. |
| Ignore scope | `oxlint --debug files .` included normal source and excluded deliberately unsafe sentinels under `node_modules/`, `dist/`, and `.test-dist/`. |
| Non-mutation and cleanup | Source/configuration/manifest/lockfile SHA-256 snapshots were unchanged across lint probes. All temporary examples were removed; final lint passed. |
| Required commands on task branch | `pnpm lint`: exit 0; `pnpm test`: 11 test files passed, 0 failed; `pnpm build`: exit 0. |
| Google Chrome | `/tests/missions.html`: all 10 mission browser checks passed, including complete enemy turns, restarts, and 10/25-turn survival. Temporary rejection fixture confirmed one logged error and no unhandled rejection; fixture removed afterward. |

Final review identified one environment-enforcement gap, fixed with `eslint/no-undef` and a failing-then-passing regression using the unmodified lint command. No other findings or declined judgments remained. Frozen offline installation also passed with the declared pnpm version and the updated lockfile.

Integration: local `main` had not advanced beyond the recorded base, so integrating it into the task branch was already up to date. The squash result on `main` passed `pnpm lint`, all 11 test files, and `pnpm build`. The task branch is retained; no remote operations were performed. The final response records the resulting squash commit SHA and post-commit verification. Remaining limitation: these checks do not enable TypeScript strict mode or guarantee runtime correctness.
