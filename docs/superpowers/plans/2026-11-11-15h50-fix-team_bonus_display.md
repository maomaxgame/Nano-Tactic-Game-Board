# Team composition bonus presentation

**Branch:** `maxime_a/2026_11_11/15h50_fix_team_bonus_display`
**Base commit:** `f9f42c466c2b9be8f2ccefecb0fc9775beccf24a`

## Request and scope

Remove the visible composition instructions and selected-unit counter. Display the small-squad bonus only when its amount is positive; make it elegant and bright, visibly optional and rewarding.

Keep the existing screen-reader descriptions/live selection count, unit cards, keyboard controls, selection limits, reward calculation and Test behavior. Use existing CSS and markup; no dependency, new artwork, gameplay change or save migration.

## Files and call paths

- `src/main.ts`: composition markup and `updateTeamSelection`, called when opening the picker or toggling a unit.
- `src/style.css`: screen-reader-only utility and a compact gold bonus treatment.
- `tests/campaign.html`: zero/positive/zero transitions, accessible hidden helpers, mobile bonus fit and unchanged launch behavior.
- `tests/menu-flow.html`: keep four-class Test selection and accessible instructions/count assertions.

## Steps and acceptance

- [x] Establish test/lint/build and Chrome campaign baseline; update browser assertions and observe expected failure.
- [x] Hide instructions/count visually through existing accessibility utility. Show positive bonus only, with optional label, prominent amount and static glow. Preserve live announcement and keyboard behavior.
- [x] Run `pnpm test`, `pnpm lint`, `pnpm build`; verify campaign and menu fixtures in Google Chrome and inspect positive/absent bonus on desktop and narrow viewport.

Local integration follows `readme_flow_implement.md`: merge latest local main, squash on main, verify resulting main, retain the task branch.

Browser commands: `pnpm test:browser`, then open `/tests/campaign.html` and `/tests/menu-flow.html` in Google Chrome. Starting the server alone is not a pass.

No unresolved decision. Scope is presentation of the existing composition screen.

## Validation evidence

Baseline and implementation: pnpm test 49 pass / 0 fail / 1 optional audio check skipped; lint/build pass. Browser RED observed on visible instructions/count before implementation. Chrome campaign PASS 8 groups after implementation, including visual hiding with retained accessibility, zero/positive/zero transitions, mobile bonus fit and unchanged selection/deployment. Chrome menu PASS 8 checks, including four-class Test limits and accessible hidden helpers. Desktop positive-bonus screenshot inspected in-session; keyboard selection and zero-bonus disappearance inspected. No animation, dependency, save or reward changes.

Independent read-only review: no actionable findings; positive/zero transitions, accessibility, hidden-state CSS and responsive layout reviewed.
