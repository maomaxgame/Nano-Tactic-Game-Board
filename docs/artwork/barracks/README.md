# Barracks world-map marker

Approved concept: `01-approved-world-map.png`, copied unchanged from the user's approved world-map preview. It depicts two black triangular military tents to the right of Hélion, with negative-space entrances and the Caserne label.

The neutral 2D reference is `02-reference-model.svg`. The matching runtime base is `src/assets/barracks-marker.svg`, a transparent 50×34 vector with the same two staggered tents. Both derive from the approved concept; they do not generate a new design.

This is a flat cartographic interface symbol on the world map. Tactical units, buildings, tile projection and the isometric renderer are unchanged. The one-time service appearance animates the marker's opacity and scale, with no additional drawn frames. Reduced motion displays both services immediately.

The source concept and prompt are recorded in `docs/artwork-prompts.md`. Browser checks in `tests/services.html` cover placement, readable labels, responsive layout and ordered reveal. Final in-game captures are recorded in the campaign validation report.
