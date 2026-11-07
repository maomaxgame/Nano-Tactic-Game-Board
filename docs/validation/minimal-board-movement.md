# Plateau simplifié, aperçu et annulation des déplacements

## Périmètre et conservation

Implémentation du prompt conservé dans `docs/superpowers/specs/2026-11-07-minimal_board_movement.md`, sur la branche `maxime_a/2026_11_07/14h09_feature_minimal_board_movement`, depuis `ee63095769191144140c3733c933aad47669150b`.

Les sept références visuelles ont été inspectées. Le sol perd ses textures denses ; les sprites existants des soldats, maisons, forteresses, forêts et montagnes sont réutilisés. Aucun nouvel objet de carte, dessin raster, atlas ou animation n'a été créé. Le pipeline et les sources artistiques existants restent inchangés. La projection reste isométrique sur tous les formats, et les contrôles restent alignés à l'écran.

Les quatre catégories visibles sont herbe, eau, forêt et montagne. L'identifiant historique 0 reste compatible et partage le rendu de l'herbe ; aucun effet de terrain n'est retiré. Les maisons et forteresses générées sont sur l'herbe. Les ponts restent des infrastructures de franchissement sur l'eau ; noyade, collisions, navigation ennemie et renforts conservent leurs règles.

## Vérifications du modèle et des interactions

| Exigence | Preuve |
| --- | --- |
| Entrer, s'arrêter et passer sur une maison ou forteresse intacte | Test `live houses and fortresses allow player entry and passage without relaxing enemy navigation` |
| Trois bâtiments sur herbe et carte connectée | `src/scenario.test.ts`, dont graine de régression `93729`, avec contrôles de toutes les contraintes de génération |
| Génération robuste | 100 000 graines LCG de cartes 10 × 12 générées, chacune avec exactement trois objectifs sur herbe |
| Aperçu pur pour les quatre types de soldats | Trois nouveaux groupes dans `src/interaction.test.ts` : route sans mutation, états/destinations invalides, bâtiment intact/occupé |
| Annuler C puis A après l'action de B, préserver dégâts et verrouillage de B | Test `undo uses reverse order, locks the acting unit, and preserves other actions` |
| Prévisions et actions refusées ne verrouillent pas ; une action exécutée verrouille | Test `rejected actions keep undo available while an intercepted shot locks movement` |
| Origine occupée sautée temporairement, ordre conservé, acteur vivant déplacé/blessé | Test `blocked origins keep chronology until free and undo the current living actor` |
| Pas de résurrection, annulation interdite pendant tour ennemi/après résultat ; historique vidé en fin de tour | Test `undo ignores removed actors, enforces turn and winner guards, and clears at end turn` |

Avant modification : `pnpm test`, `pnpm lint`, `pnpm build` passent ; 148 groupes d'assertions personnalisés. Chrome valide les 11 contrôles de projection et le plateau d'origine a été inspecté visuellement.

Après correction de revue : `pnpm test` passe avec 156 groupes d'assertions personnalisés ; le rapport Node indique 33 tests, 0 échec. `pnpm lint` et `pnpm build` passent. Les nouveaux tests ont été observés en échec avant implémentation : fonction d'aperçu absente, bouton absent, opacité manquante, génération échouant pour la graine 93729, aperçu tactile restant armé après défilement.

## Vérification Chrome

Commande : `pnpm test:browser`. Ouvrir `http://127.0.0.1:5174/tests/browser-checks.html` puis cliquer sur **Run browser scenarios**. Le nouveau scénario `tests/movement-planning.html` fait partie de cette suite. Le scénario audio `tests/battle-feedback.html` se lance séparément avec son bouton natif.

Le nouveau scénario confirme dix groupes : bouton et disponibilité, identité/opacité des quatre unités, clavier et annulation, bâtiment et restauration du déplacement, ordre C/A après action de B, origine occupée, tactile en deux taps avec réinitialisation après défilement, changement de tour, formats 1200/360/320 px, sol simplifié et silhouettes conservées. Les événements tactiles sont simulés dans Chrome ; aucun téléphone physique n'a été utilisé.

Résultats en mouvement normal : **11/11 scénarios réussis**, puis **10/10 groupes audio et feedback réussis**, lus dans Google Chrome et conservés dans `minimal-board-chrome-normal.txt` et `minimal-board-audio-normal.txt`.

| Scénario | Mouvement normal | Mouvement réduit |
| --- | ---: | ---: |
| Aperçu et annulation | 10 groupes OK | 10 groupes OK |
| Projection, zoom et conservation du DOM | 11 groupes OK | 12 groupes OK |
| Orientation | 3 groupes OK | 3 groupes OK |
| Sorties de pont | 16 cas OK | 16 cas OK |
| Tailles, bâtiments et barres de vie | 7 groupes OK | 7 groupes OK |
| Carte et combat | 13 groupes OK | 14 groupes OK |
| Prévisions de combat | 8 groupes OK | 8 groupes OK |
| Survol ennemi | 8 groupes OK | 8 groupes OK |
| Armes à distance | 7 groupes OK | 7 groupes OK |
| Tactiques ennemies | 4 groupes OK | 4 groupes OK |
| Missions et renforts | 10 groupes OK | 10 groupes OK |
| Audio et feedback | 10 groupes OK | 10 groupes OK |

Résultats en mouvement réduit : **11/11 scénarios réussis**, puis **10/10 groupes audio et feedback réussis**. La valeur `prefers-reduced-motion: reduce` a été activée dans Rendering et confirmée par le scénario lui-même, puis rétablie à son état initial. Les preuves sont dans `minimal-board-chrome-reduced.txt` et `minimal-board-audio-reduced.txt`.

Captures natives de Chrome inspectées :

- [Carte aléatoire de l'application réelle](../screenshots/minimal-board-random.jpg)
- [Origine fantôme et destination sur bâtiment avant confirmation](../screenshots/minimal-board-preview-desktop.jpg)
- [Déplacement confirmé et bouton d'annulation actif](../screenshots/minimal-board-undo-enabled.jpg)
- [Interface dans un viewport Chrome de 360 × 640](../screenshots/minimal-board-mobile.jpg)

La capture mobile conserve DevTools autour du viewport pour montrer les dimensions utilisées. L'interface réelle garde HUD, ordre ennemi, annulation, fin de tour et réglages visibles. Aucun navigateur autre que Chrome ni téléphone physique n'a été testé.

Après intégration du dernier `main` local (déjà à jour) et fusion squash, `pnpm test`, `pnpm lint` et `pnpm build` ont été relancés sur `main` : trois commandes réussies, 33 tests Node et 156 groupes personnalisés, aucun échec. Le code final est identique à celui de la branche ayant passé les contrôles Chrome. Le compte-rendu final fournit le SHA du commit squash ; la branche de plan reste conservée. Aucun déploiement ni accès Git distant.

## Revue et corrections

Une revue indépendante de la branche a identifié deux problèmes importants, corrigés avec régressions observées en échec puis réussies :

- Certains tirages n'avaient plus assez d'herbe proche des alliés pour les trois objectifs. La zone de déploiement conserve maintenant son herbe, sans boucle de régénération ; les autres régions gardent forêts et montagnes. La graine 93729 vérifie la correction.
- Le défilement tactile pouvait garder une destination armée. Un défilement réinitialise maintenant la destination tactile et ses deux représentations ; le tap suivant redevient un aperçu.

Les scénarios existants ont aussi détecté une régression du survol conservé pendant un changement de sélection/focus. La navigation par flèches utilise la nouvelle destination clavier, tandis que les changements de sélection/focus programmatiques conservent le survol existant. Les assertions de combat n'ont pas été affaiblies. La couleur du danger conserve son intensité précédente avec un hachurage supplémentaire.

Décisions d'exécution : CSS de l'aperçu et du sol commité ensemble car les sélecteurs des unités superposées sont partagés ; herbe réservée dans le déploiement pour garantir les objectifs. Conséquence visuelle : les forêts aléatoires commencent hors de la zone initiale des alliés. Aucun problème mineur n'a été différé par la revue.
