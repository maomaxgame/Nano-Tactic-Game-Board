# Expliquer la perte du secondaire

Branche `maxime_a/2026_11_18/12h39_feature_secondary_failure`

Base commit `280ff7e780ed61f9700557f5d075fbe72a389b1c`

Le secondaire passe à « Échoué » sans indiquer l’événement qui a coûté le bonus. Afficher le premier dégât ou la première perte qui viole sa condition dans le HUD et au bilan. Donner le type de cible, la cause et les PV perdus. Identifier les unités par leur rôle et les bâtiments par leur camp.

- Compléter les tests de `src/secondary.test.ts` et le scénario `tests/missions.html` avant de changer le comportement. Vérifier une blessure, une perte, le motif affiché après l’impact, le même motif au bilan et sa remise à zéro au redémarrage. Vérifier avec `src/objectives.test.ts` que détruire le bâtiment adverse préserve aussi « Perfect bâtiments ».
- Enregistrer dans `damageAt` un événement compact facultatif lors du passage de `failed` à vrai. Réutiliser les règles existantes sur les unités alliées et les bâtiments, la cause du dégât et le montant effectivement appliqué. Les événements suivants et les simulations doivent laisser le motif initial intact.
- Formater le motif dans `secondaryObjectiveInfo` et l’intégrer au HUD et au bilan dans `src/main.ts`. Présenter une ancienne sauvegarde sans motif avec le statut disponible. Valider les champs éventuels à la lecture de la sauvegarde dans `src/player-progress.ts`. Laisser les conditions, gains et séquences d’impact suivre leurs règles actuelles.
- Établir la référence Chrome avec `pnpm test:browser missions campaign`, puis rejouer `missions objectives campaign hud-clarity` en Chrome headless muet. Inspecter le HUD et le bilan en 1280 et 390 px après une perte de bonus. Exécuter `pnpm test`, `pnpm lint` et `pnpm build` avant et après le squash sur `main`.
