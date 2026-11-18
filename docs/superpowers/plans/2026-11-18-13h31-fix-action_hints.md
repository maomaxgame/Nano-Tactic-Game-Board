# Expliquer les options de l’unité sélectionnée

Branche `maxime_a/2026_11_18/13h31_fix_action_hints`

Base commit `56a403f74467d22d8add79b29dcfd2f254bd2ed4`

Le cartouche demande de choisir une cible pour le Cutter du scénario tactique même après son déplacement hors de portée. Une unité encerclée reçoit aussi une instruction de déplacement. Donner une indication adaptée au coup réellement disponible.

- Compléter d’abord `tests/tactical-flow.html` avec le Cutter déplacé sans cible, puis avec un soldat encerclé sans cible ou avec une action possible depuis sa case.
- Dans `src/main.ts`, utiliser les destinations calculées et la disponibilité du moteur. Signaler l’absence de cible ou de coup. Si rester permet d’agir, indiquer la validation de la case actuelle. Si le dialogue d’escorte est la seule action possible, le désigner. Conserver les indications usuelles pour les autres actions, le soin, l’inspection et le déploiement.
- Préserver le choix et la désélection dans le bandeau, la possibilité de rester, l’annulation et la fin volontaire du tour. Garder le HUD à plat. Vérifier le texte et le cartouche sur écran étroit.
- Tester dans Chrome headless muet avec `tactical-flow hud-clarity medic objectives` et `--reduced tactical-flow`. Exécuter `pnpm test`, `pnpm lint` et `pnpm build` avant et après squash local.
