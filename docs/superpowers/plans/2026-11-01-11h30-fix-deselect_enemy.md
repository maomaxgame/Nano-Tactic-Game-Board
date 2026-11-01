# Enemy Inspection Deselect Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Clear enemy inspection on an ordinary left click on an empty map cell or noninteractive interface area, without changing the match or existing controls.

**Branch:** `maxime_a/2026_11_01/11h30_fix_deselect_enemy`
**Base commit:** `f735aef03b489b3564a78f28f05f2447ba8129dd`
**Spec:** `../documents/my_request/request_model.md` (workspace request outside this Git repository)

**Architecture:** Retain the shared selection and action flow. Give cell selection an explicit indication that this is an ordinary pointer click; clear an enemy selection only for an existing empty cell in that case. Extend the existing noninteractive-area handler for enemy selection while preserving its current behavior for friendly units. Re-render through the existing path to remove selection and range previews.

**Tech stack:** TypeScript, Vite, existing Node test scripts and browser DOM.

## Scope and decisions

- Original request: clicking an empty non-action cell or a noninteractive interface area deselects an inspected enemy; remove inspection markers and previews without changing positions, health, spent actions or turn. Preserve selectable units, valid actions, controls, friendly behavior, map dragging, keyboard and right-click behavior.
- An ordinary left click means a pointer-generated left click without Shift, Ctrl, Alt or Meta. Keyboard-generated activation and modified clicks keep their prior behavior; selecting another unit and valid actions retain priority.
- Only existing board cells count as empty cells; an invalid out-of-bounds position keeps its existing behavior. Noninteractive background excludes the existing interactive-element selector and dialog.
- No new dependencies, features, visual redesign, or game-rule changes. No unresolved design decisions.
- Expected files: `src/interaction.ts` (cell decisions), `src/main.ts` (mouse event wiring and background deselection), `src/interaction.test.ts` (observable interaction regression coverage). Existing `src/panning.ts`, navigation, game logic, CSS, fixtures and configuration remain unchanged unless evidence requires otherwise.
- Callers: `chooseCell` is invoked by `choose` in `src/main.ts` and by interaction tests. Table click covers both pointer and keyboard activation; keyboard A is handled separately. Existing app capture listener suppresses drag-generated click; right-click uses contextmenu.

## Steps

1. Add focused tests for empty-cell enemy deselection without game mutation, keyboard/default and explicit attack behavior, replacement selection, and preserved friendly actions. Run `pnpm test` and confirm the new enemy test fails for the intended reason.
2. Implement pointer-only empty-cell behavior in `chooseCell` and the table event wiring; extend the background handler without changing control handling or friendly behavior. Run `pnpm test` and `pnpm build`.
3. In a browser against `pnpm dev --host 127.0.0.1`, inspect an enemy and click an empty tile and noninteractive area; verify selection, movement and range previews clear, unit state and turn remain unchanged. Verify switching units, buttons, settings/dialog, panning, keyboard selection and right-click still work. Test a drag ending on a background area and a tile, plus clicks with modifiers.
4. Review the diff, commit implementation, merge latest local `main` into this branch, rerun `pnpm test` and `pnpm build`, and complete the authorized local squash merge to `main`. Run those checks again on `main`.

## Acceptance criteria

- Ordinary mouse clicks on an empty cell or noninteractive area clear enemy selection and all inspection previews, with the game unchanged.
- Clicks on units and valid actions work as before; interface controls remain functional and do not spuriously deselect an inspected enemy.
- Friendly interaction, keyboard activation, right-click, modified clicks and drag gestures preserve prior behavior.
- Automated tests, production build, and browser checks described above pass.

## Original request

# Désélection d’une unité ennemie au clic gauche

Dans `nano-tactic-game-board-front/`, lorsqu’une unité ennemie est sélectionnée pour inspection, un clic gauche simple sur une zone de l’interface qui n’est ni un élément sélectionnable ni la cible d’une action valide doit la désélectionner.

## Comportement attendu

- Un clic sur une case sans unité sélectionnable qui n’est pas la cible d’une action valide, ou sur une zone non interactive de l’interface, désélectionne l’unité ennemie.
- La désélection retire les indications liées à son inspection, notamment la sélection et les aperçus de déplacement et de portée. Elle ne modifie pas l’état de la partie : positions, points de vie, actions utilisées et tour restent inchangés.
- Les clics sur les unités sélectionnables et les actions valides conservent leur comportement actuel. En particulier, sélectionner une autre unité doit continuer à fonctionner.
- Les boutons, menus et autres commandes de l’interface conservent leur comportement normal. Leurs clics ne doivent pas être traités comme des clics sur une zone non interactive.
- Le comportement existant des unités alliées reste inchangé. Un glissement de la carte ne doit pas être interprété comme un clic ; les contrôles au clavier et le clic droit doivent continuer à fonctionner.

## Vérification

- Ajouter ou adapter les tests pertinents pour couvrir la désélection d’une unité ennemie, l’absence de modification de la partie et la préservation des interactions existantes.
- Exécuter `pnpm test` et `pnpm build` depuis `nano-tactic-game-board-front/`.
- Vérifier dans le navigateur la désélection sur une case et sur une zone non interactive, la sélection d’une autre unité, les commandes de l’interface et le glissement de la carte.
