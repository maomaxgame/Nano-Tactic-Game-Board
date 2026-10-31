# Build the tactical map

**Branch:** `maxime_a/2026_10_31/21h36_feature_build_tactical_map`

**Base commit:** `e0bb9d226c8e2120e10f6b55cdbd3ce125a16cea`

**Request:** `documents/my_request/request_model.md` in the workspace root

## Outcome and scope

Replace the Vite starter with a polished, read-only 2D pixel-art tactical map inspired by Into the Breach. Start with a 20-by-20 example containing varied terrain, buildings and all three unit types across both teams. Every cell holds `groundTypeID`, `buildingID` and either `null` or a `{ unitID, teamID }` object using the request's exact numeric IDs. Render the three layers together and distinguish the teams.

A labeled, keyboard-accessible modal changes row and column counts independently. Apply changes only for valid positive whole numbers; cancel and Escape leave the board unchanged. Preserve cells that remain inside the resized board, remove cells outside reduced bounds, and initialize newly added cells as empty. Let users scroll the board on small screens.

Cell editing, movement, combat, AI behavior, and persistence are outside this request. Bridges are suggested on water but are not restricted to it. Use original artwork instead of copying game assets.

## Design decisions

- Use the existing Vite/TypeScript application and browser-native `<dialog>`; add no runtime dependencies.
- Use a deterministic example board so visual and data checks are repeatable. Newly added cells are `{ groundTypeID: 0, buildingID: 0, unit: null }`.
- Limit each dimension to 100 cells to prevent accidental, unbounded browser allocations. Explain the limit beside the inputs and reject values outside it without changing the board.
- Use a semantic table with descriptive cell labels, a keyboard-focusable scroll region, and an accessible terrain/unit legend. Keep every visual layer visible when a cell has multiple occupants.
- Create original pixel-art atlases for terrain and pieces; assess their alignment and readability before using them. Avoid placing copied images or game-specific characters in the application.

## Expected files and interfaces

- `src/map.ts`: cell and unit types, ID labels, deterministic example-map creation, dimension validation and resizing.
- `src/map.test.ts`: focused tests for ID coverage, initial layout, dimension validation and resize behavior.
- `src/main.ts`, `src/style.css`, `index.html`: board, legend, modal, responsive layout and event handling.
- `src/assets/`: original atlas, plus removal of unused starter artwork when no longer referenced.
- `package.json`, `.gitignore`: document a test command using installed TypeScript and Node's built-in test runner; ignore its compiled output.
- Remove unused starter counter and public Vite artwork after updating callers.

## Steps

### Task 1: Map data and behavior

1. Add `src/map.test.ts` first. Cover the 20-by-20 example, every requested ID including `unitID: 0` and `teamID: 0`, invalid dimensions, preservation when growing and shrinking, removal outside reduced bounds, and empty cells after enlargement.
2. Add a `pnpm test` script that compiles the TypeScript test and data module into ignored `.test-dist/`, then executes `node --test .test-dist/map.test.js`. Run it and confirm the tests fail because map behavior is absent.
3. Implement the smallest deterministic data model in `src/map.ts`. Run `pnpm test` and `pnpm build`.

### Task 2: Artwork and interface

1. Generate and inspect original, consistently styled pixel-art atlases with distinct terrain, buildings, and soldiers. Store the selected assets inside `src/assets/`.
2. Replace starter HTML/CSS with a responsive map, a concise legend, labeled size controls, and the modal. Render terrain, buildings and units from the same cell data; keep teammates and enemy units visually distinct.
3. Wire the modal to the data model. Verify cancel, Escape, invalid input, apply, growing, shrinking and re-expanding. Remove unreferenced starter assets and counter code.
4. Run `pnpm test` and `pnpm build`. Start the development server and manually inspect the map, responsive scrolling and modal in a browser, including keyboard operation.

### Task 3: Review and integration

1. Review the full diff against the request and this plan. Fix defects and rerun affected checks.
2. Commit implementation on the plan branch. Merge the latest local `main` into the branch and rerun `pnpm test`, `pnpm build`, and affected browser checks.
3. Switch the original checkout to `main`, squash merge the plan branch, and commit `feat: add tactical map`.
4. Run `pnpm test`, `pnpm build`, and the affected browser checks on resulting `main`. Report the squash commit and any verification limits. Keep the plan branch.

## Acceptance criteria

- The initial board has exactly 20 rows and 20 columns and demonstrates the requested terrain, buildings and units, including both teams.
- Each tile has the specified numeric IDs and nullable unit structure. Zero remains a valid unit and team ID.
- Terrain, building and unit layers remain identifiable when combined; cells are display-only.
- The size dialog validates whole-number dimensions, supports keyboard use, applies changes correctly, and leaves data untouched on cancel or Escape.
- Shrinking removes cells outside bounds; expanding later adds empty cells rather than restoring removed data.
- The page remains usable on narrow screens, including access to the whole map.
- `pnpm test` and `pnpm build` pass, and the requested behavior has been manually checked in a browser.
