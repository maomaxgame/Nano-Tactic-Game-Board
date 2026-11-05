# Map and combat review

## Validation

- `pnpm test`: 7 test files pass, 0 failures.
- `pnpm build`: TypeScript and production build pass.
- `git diff --check`: pass.
- Google Chrome: 13 integration checks pass with normal motion; 14 pass with reduced motion. Native drag and wheel input also checked manually.
- Independent review: one HUD timing issue fixed and covered by a browser regression check observed failing before the fix, then passing. No remaining findings.

To reproduce browser checks, run `pnpm dev --host 127.0.0.1` and open [the checks page](http://127.0.0.1:5173/tests/map-combat.html) in Google Chrome. For the reduced-motion run, open DevTools → Rendering, set `prefers-reduced-motion` to `reduce`, keep DevTools open, and reload the checks page. Closing DevTools restores normal motion.

## Captures

- [Default map at 100%](map-100.png): graphical health, source rings, target brackets, and directional threats without map ID badges.
- [Map after native wheel and drag](map-zoom-pan.png): all overlays and health remain aligned.
- [Combat result](combat-feedback.png): actual unit displacement and damaged building bars after an enemy turn; subsequent threats include a shared target.
- [Normal-motion checks](browser-checks.png): 13 passing integration checks.
- [Reduced-motion checks](reduced-motion-checks.png): 14 passing checks with Chrome emulation enabled.

Physical trackpad hardware was not tested. Pixel, line, and page delta normalization and zoom limits are tested directly without a browser. Browser playback covers impact, push, building destruction, and cancellation; Node tests also cover collisions, water deaths, lethal and collateral damage for both teams.
