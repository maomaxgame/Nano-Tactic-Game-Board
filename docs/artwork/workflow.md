# Map artwork workflow

Apply this workflow whenever creating a new unit, building, terrain element, or other visible map object. Follow the existing planning and implementation workflows when code changes are requested.

After the isometric conversion, the playable map always remains 2D isometric. Every new map asset must fit that view. HUD and screen-space UI remain flat and screen-aligned. Tile-bound overlays follow the map projection; contextual information attached to map elements may also use 2D isometric presentation when appropriate. Choose flat or isometric presentation per information type, preserving readability and a clear association with its element.

Keep the production chain in this order:

**2D artwork → 2D reference model → isometric 2D base sprite → coherent animation frames → in-game verification.**

## 1. Establish the visual brief

- Identify the element's role, team, equipment, tile footprint, and existing gameplay actions. Do not invent mechanics to justify an animation.
- Preserve all existing functionality and necessary information. Match the references' clean presentation through readable silhouettes, restrained detail, and clear visual hierarchy; visual simplification must not remove capabilities or meaningful feedback.
- Read `documents/my_request/request_model.md`, inspect the graphical references in `documents/my_request/graphical_reference/`, and compare with existing game assets. Paths are relative to the workspace root.
- Preserve the game's own characters and objects. Reference-game mechs demonstrate rendering and motion; they do not replace the existing human soldiers or determine the identity of new elements.

## 2. Create the 2D artwork

- Create an original concept image defining the element's silhouette, proportions, palette, equipment, materials, and distinctive details.
- Match the established art direction and make the element distinguishable from existing types at map scale.
- Inspect and correct the artwork before deriving the reference model. Keep the source image as the element's design reference.

## 3. Create the 2D reference model

- Derive a clean, neutral representation from the artwork, using the actual artwork image as a reference. This is a 2D design model; no 3D modeling stage is required.
- Fix the proportions, palette, outline style, equipment, and relative scale. Identify parts that can move and parts that must remain anchored.
- Keep this model as the shared identity reference for the isometric sprite and every animation. Resolve design inconsistencies before proceeding.

## 4. Create the isometric 2D base sprite

- Derive the sprite from the same reference model. Match the board's camera angle, pixel density, lighting, and scale relative to neighboring elements.
- Use crisp pixel art and a readable silhouette. Keep units and buildings upright and anchored to their logical tile footprint.
- Give isolated objects transparent backgrounds, consistent frame dimensions, and a stable ground pivot. Follow the existing renderer's treatment of terrain and shadows.
- Check the sprite at its actual in-game size before creating animation frames.

## 5. Create coherent animations

- Derive every frame from the same isometric base sprite and 2D reference model. Supply the reference images when creating variants; do not independently redesign each frame from text.
- Use multiple drawn poses, with a maximum of **4 drawn frames per animation, per element**. Frames may be reused within or between sequences. Choose playback timing independently of the video-analysis sampling intervals.
- Units need idle, attack, and hurt animations tied to their existing gameplay actions. Animate their anatomy or equipment: articulated weapon motion for artillery and tanks, torso and arm motion for humanoids, and appendage motion for creatures.
- Buildings and other objects need an appropriate ambient or functional animation, such as lights, flags, foliage, or a moving mechanism that belongs to their design. Add attack or damage states only when the element already supports those actions.
- Preserve identity across all states: same silhouette, proportions, palette, equipment, perspective, lighting, outlines, and scale. Keep supporting feet, tracks, foundations, and pivots stable unless the action intentionally moves them.
- Create real pose or detail changes; transforms and flashes may complement the artwork. Prevent unintended jumps, cropping, resizing, or flicker between frames and when returning to idle.

## 6. Verify and retain the sources

- Compare the artwork, reference model, isometric base, and all animation states together. Inspect a contact sheet and animated playback at actual map scale.
- Check readability beside existing assets, depth ordering, alignment, transparency, frame limits, and consistent appearance across states.
- When integrating into the game, use the existing rendering and combat playback. Verify triggers, reset/cancellation, and reduced-motion behavior in Google Chrome; run the relevant project checks.
- Retain the artwork, reference model, base sprite, and animation sources under the existing asset/documentation organization. Runtime imported images belong in `nano-tactic-game-board-front/src/assets/`.
- Record the prompts, reference assets, and resulting filenames in the existing `nano-tactic-game-board-front/docs/artwork-prompts.md`. Reuse these sources for future edits to the same element.
