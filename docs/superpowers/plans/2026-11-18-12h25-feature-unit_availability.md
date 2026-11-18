# Repérer les alliés qui peuvent encore jouer

Branche `maxime_a/2026_11_18/12h25_feature_unit_availability`
Base commit `0e6dea45b64f74de35f0d09d764129da318f935c`

Le bandeau indique les phases dépensées. Un joueur doit toutefois sélectionner un allié pour savoir s’il lui reste une destination ou une cible. La demande est de rendre ces alliés repérables et sélectionnables dans le bandeau tout en gardant la fin du tour volontaire.

- Afficher un repère ▶ associé au libellé accessible « Peut agir » et à une légende du bandeau pendant le tour joueur dès qu’une autre case est atteignable ou qu’une action est possible depuis sa case. Rester sur place compte lorsque cela permet d’agir, par exemple pour soigner ou parler à une escorte inactive. Cela exclut une unité encerclée sans cible, même si elle peut valider sa position.
- Réutiliser les règles de déplacement, de ciblage et de dialogue dans `src/game.ts`. Conserver les indices de phases et les boutons de sélection existants dans `src/main.ts` et `src/style.css`.
- Garder tous les contrôles existants, dont la sélection d’un allié épuisé pour inspection, l’annulation du déplacement et la fin de tour. Masquer l’indication pendant le déploiement, les animations, le tour ennemi et après le résultat.
- Reproduire d’abord l’absence de l’indication dans `tests/tactical-flow.html`. Vérifier la sélection sans dépense, les mises à jour après déplacement, annulation et action, et le bouton de fin de tour. Ajouter dans `src/tactical-flow.test.ts` des cas moteur pour un allié bloqué, une cible d’attaque depuis la case actuelle, un soin et un dialogue d’escorte.
- Exécuter `pnpm test`, `pnpm lint`, `pnpm build` et les scénarios Chrome muets `pnpm test:browser tactical-flow hud-clarity tactical-readability medic objectives` et `pnpm test:browser --reduced tactical-flow`. Si le runner local est encore en cours de modification, utiliser sa copie de validation en isolant ces changements du commit. Inspecter les captures du bandeau en 1280, 390 et 320 pixels.
- Vérifier la branche après intégration du dernier `main`, faire un squash local et répéter les contrôles sur `main`. Conserver les changements locaux en cours sur le runner.
