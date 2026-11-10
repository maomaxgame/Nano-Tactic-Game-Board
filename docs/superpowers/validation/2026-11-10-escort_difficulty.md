# Validation — difficultés de l’escorte

## Demande et périmètre

Source : `../documents/my_request/request_model.md`, avec la clarification utilisateur : premier pas effectif = prévisualisation T−1 ; arrivée au tour suivant, même si l’escorte attend. Une case occupée bloque uniquement son renfort selon les règles existantes.

Plan : `docs/superpowers/plans/2026-11-10-23h12-feature-escort_difficulty.md`.
Branche : `maxime_a/2026_11_10/23h12_feature_escort_difficulty`.
Base : `8f6b9f61385aa024a5122e5b8d14d5aa990e20e1`.
Plan initial commité : `19cb03d`.

Les trois niveaux appliquent respectivement 10/7/5 PV, 3–4/4–5/6–8 ennemis initiaux, 2–3/3–4/4–5 ennemis par vague et 5/5/4 tours entre vagues. Aucun changement d’artwork, de projection, de dépendance ou de caractéristiques des civils ordinaires.

## Référence et TDD

- Node.js `v26.0.0`, pnpm `10.20.0`.
- Référence : `pnpm test` réussit, avec 340 scénarios assert-based ; bilan Node : 45 réussites, 0 échec, 1 test audio opt-in ignoré. `pnpm lint` et `pnpm build` réussissent.
- Chrome de référence : 41 groupes de difficulté réussis.
- RED moteur : échecs observés sur difficulté absente, PV fixes, effectif initial, taille des vagues et cadence Difficile. Le test du HUD échoue aussi avec l’ancien maximum fixe.
- GREEN moteur : 347 scénarios assert-based réussis, dont les sept nouveaux scénarios d’escorte ; bilan Node inchangé : 45 réussites, 0 échec, 1 opt-in ignoré.
- RED interface : Chrome affiche `FAIL: escorte : sélection clavier en Facile` avant ajout de l’escorte au sélecteur de difficulté.
- RED revue : Chrome affiche `FAIL: taille : les effectifs d’escorte suivent la difficulté, pas une plage générique de 2 à 7` avant correction du texte des options.
- Après correction : `pnpm test`, `pnpm lint`, `pnpm build` et `git diff --check` réussissent. Les sorties sont conservées sous `../documents/verification/escort_difficulty-2026-11-10/`.

## Vérification dans Google Chrome

Serveur : `pnpm test:browser`, `http://127.0.0.1:5174`. Résultats lus dans les pages exécutées ; le démarrage du serveur n’est pas considéré comme une preuve de réussite.

| Scénario | Mouvement normal | Mouvement réduit |
| --- | --- | --- |
| `tests/difficulty.html` | 48 groupes réussis | 48 groupes réussis |
| `tests/objectives.html` | 19 groupes réussis | 19 groupes réussis |
| `tests/objective-visibility.html` | 5 groupes réussis | 5 groupes réussis |

Mouvement réduit activé via le panneau Rendering de Chrome (`prefers-reduced-motion: reduce`), confirmé par les résultats des pages d’objectifs et de lisibilité.

Inspection visuelle dans Chrome : vignette Difficile à 360 px, textes et focus lisibles ; HUD de l’escorte avec PV réels, cadence et annonce de vague ; plateau conservé en 2D isométrique, HUD plat. Les contrôles existants couvrent également les zooms extrêmes, les repères sur forêt et l’accessibilité du trajet.

## Audit des neuf critères d’acceptation

| Critère | Preuve |
| --- | --- |
| 1. Paramètres des trois difficultés | Tests d’initialisation inclusive et de rôles ordinaires dans `escort.test.ts` ; huit cartes générées par niveau avec effectif haut ; valeurs et jauges vérifiées dans Chrome. |
| 2. Dialogue et consommation d’action | Tests réels de validation du déplacement/action à chaque niveau ; scénario Chrome validant le déplacement puis parlant à la cible. |
| 3. Aucun calendrier avant le premier pas | Trois tours bloqués avant le premier déplacement dans les tests moteur ; aucun marqueur ni date de vague avant déplacement. |
| 4. Mouvement, poussée et attente | Assertions existantes conservées : trajet fixe, poussées légales/illégales, feu, déplacement avant attaque, reprise après déplacement forcé et interruption du générateur. |
| 5. T−1 puis arrivée malgré attente | Tests moteur et Chrome : première vague à la date annoncée avec escorte bloquée ; cellules/types conservés, blocage individuel et coût de 2 PV. |
| 6. Récurrence sans réinitialisation | Bornes basses et hautes des vagues à chaque niveau, cadence exacte jusqu’au-delà du tour 31, escorte immobile ; capacités 0 et 1 ne suspendant pas le calendrier. |
| 7. Victoire à l’extraction | Tests à chaque niveau : victoire avant une attaque mortelle, aucune victoire sur simple élimination ; extraction réelle dans Chrome annulant une vague annoncée. |
| 8. Défaites avant/après dialogue | Perte de la cible ou des soldats à chaque niveau, annulation des vagues et marqueurs ; déploiement en attente sans défaite prématurée. |
| 9. Interface cohérente | Sélection clavier, cycle 1→2→3→1, couleurs/focus, PV après dégâts et mort, soin plafonné, cadence, descriptions et options ; annulation, redémarrage, redimensionnement et présentation à 360 px. |

## Revue et décisions

Revue indépendante en lecture seule de `8f6b9f6..81d9d04`, reliée au code consommateur et aux trois modules de tests pertinents. Aucun défaut moteur ou d’API signalé. Le texte de dimensionnement omettait l’escorte : corrigé, avec régression Chrome RED→GREEN. Aucun point mineur différé.

- HUD de PV/cadence livré avec le moteur plutôt qu’au second commit : évite un état intermédiaire incohérent ; aucun changement de règle.
- Scénario d’annulation corrigé pour passer par une vraie extraction et le bouton de nouvelle partie : l’ancien montage quittait vers le menu puis invoquait un contrôle de jeu masqué. Le parcours de production reste inchangé.
- Ciblage et immunité de l’escorte inactive conservés, comme demandé pour les comportements non précisés. Les modifier aurait changé la jouabilité hors périmètre.
- Placement limité par les cases disponibles et équilibrage prescrit conservés. Une carte authored trop petite peut donc contenir moins d’ennemis, selon la convention existante ; les cartes générées testées accueillent tous les effectifs demandés.

## Intégration

Synchronisation avec le dernier `main` local : `Already up to date.` Les commandes `pnpm test`, `pnpm lint` et `pnpm build` passent sur la branche intégrée. Fusion squash locale effectuée sur `main`. Vérification du squash `9a1ab5f` : 347 scénarios assert-based, 45 réussites Node, aucun échec et un test audio opt-in ignoré ; lint et build réussis. Chrome réexécuté sur cet arbre : 48 groupes de difficulté, 19 groupes d’objectifs et 5 groupes de lisibilité réussis en mouvement réduit. Les modes normal et réduit avaient aussi tous deux passé les 72 groupes sur la branche du plan, dont les sources sont identiques. Sorties conservées dans `../documents/verification/escort_difficulty-2026-11-10/main-*.log`. La mise à jour de clôture ne modifie que ce rapport et le statut du plan ; aucune source ni assertion de test ne change après cette validation. Branche du plan conservée.

Aucun déploiement, push ou suppression de branche demandé. Le test audio opt-in reste désactivé comme dans la référence ; les sons du jeu ne sont pas modifiés.
