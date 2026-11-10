# Validation — retour de l’escorte

## Règles appliquées

- Après activation du dialogue, les attaques ennemies et leur recherche de position donnent priorité au Civil-escorte lorsqu’il peut être ciblé légalement, même si un soldat alternatif est éliminable. Les cibles de repli et les intentions annoncées gardent leurs conventions existantes.
- Le Civil-escorte ne pousse aucune unité. Toute unité alliée ou ennemie sur sa prochaine case le fait attendre. Le joueur doit dégager le passage ; poussée et destruction du bloqueur sont toutes deux testées.
- Les poussées externes du civil restent possibles. Difficultés, PV, trajet, reprise après déplacement forcé, ordre des phases, renforts et autres objectifs restent couverts par les assertions existantes.
- Instructions et retours d’interface adaptés. `../documents/my_request/request_model.md`, hors dépôt frontal, est également réconcilié avec les deux dernières demandes.

Plan : `docs/superpowers/plans/2026-11-11-00h13-fix-escort_return_rules.md`.
Branche : `maxime_a/2026_11_11/00h13_fix_escort_return_rules`.
Base : `276e58cd2b90ab8e3f60aadf178956f490d614f0`.
Commit du plan : `09d52c4`.

## Preuves

- Référence : `pnpm test` passe avec 347 scénarios assert-based, 45 réussites Node, aucun échec et un test audio opt-in ignoré ; `pnpm lint` et `pnpm build` passent.
- RED : huit échecs attendus contre l’ancien moteur — attente devant un ennemi, case libre derrière le bloqueur, priorité pour chacun des cinq rôles et recherche d’une position de tir contre le civil.
- GREEN : 354 scénarios assert-based passent, dont tous les rôles et les trois difficultés avec civil avançant ou bloqué. Les tests vérifient prévisualisation sans mutation, attaque réelle, soldat alternatif vivant, poison, poussée sans dégâts, repli quand une ligne de tir est bloquée, dégagement par le joueur et dégâts de feu.
- L’ancienne assertion du HUD annonçant une poussée ennemie a été adaptée à la nouvelle règle : attente devant les deux camps et absence d’annonce de poussée, sans retirer les assertions de coordonnées, PV, trajet ou survie.
- `pnpm lint`, `pnpm build` et `git diff --check` passent. Aucun changement de dépendance, artwork ou configuration.

## Google Chrome

Serveur lancé avec `pnpm test:browser` ; résultats lus dans les pages exécutées, après chargement du moteur et résolution des animations.

| Page | Résultat en mouvement normal |
| --- | --- |
| `tests/objectives.html` | 20 groupes réussis, également 20 en mouvement réduit |
| `tests/enemy-ai.html` | 4 groupes réussis |
| `tests/objective-visibility.html` | 5 groupes réussis |

Le scénario d’objectifs confirme l’attente réelle devant un ennemi intact, sa destruction par une action du joueur, la reprise du civil avec feu présenté, le premier préavis et les vagues récurrentes. Une autre situation présente le dernier soldat à 1 PV et un Rifle : l’intention annonce le civil et le tir réel lui inflige 3 dégâts, sans toucher le soldat. Le HUD reflète ces dégâts. Le contrôle mobile, la projection isométrique, le HUD plat, le trajet sur forêt et les zooms extrêmes passent.

Inspection visuelle effectuée dans Chrome : HUD 4/7 PV, soldat 1/5 PV intact, attente et prochaine vague visibles, carte isométrique conservée.

## Revue et décisions

Revue indépendante en lecture seule : aucun défaut signalé. Le score de priorité est ajouté au premier champ sans décaler les indices consommés par les gardes et les poussées protectrices. La condition porte sur l’impact réel ou les effets, y compris poison, explosion et déplacement sans dégâts.

Le début du retour correspond à l’activation existante du dialogue. La suppression de poussée concerne exclusivement l’action automatique du Civil-escorte ; les capacités des soldats et des civils ordinaires restent inchangées. Aucun point différé.

## Intégration

Synchronisation avec le dernier `main` local : `Already up to date.` Tests, lint et build passent sur la branche intégrée. Fusion locale selon `readme_flow_implement.md`, avec conservation de la branche du plan. Squash local `0893737` vérifié sur `main` : 354 scénarios assert-based, 45 réussites Node, aucun échec, un opt-in audio ignoré ; lint et build réussis. Chrome réexécuté sur ce commit en mouvement réduit : 20 groupes d’objectifs, 4 groupes d’IA et 5 groupes de lisibilité réussis. Le dernier ajustement de clôture ne modifie que ce rapport et le statut du plan ; les sources et tests restent identiques à cet arbre vérifié. Branche du plan conservée.

Sorties conservées dans `../documents/verification/escort_priority-2026-11-11/`. Aucun déploiement ni push. Le test audio opt-in reste désactivé comme dans la référence.
