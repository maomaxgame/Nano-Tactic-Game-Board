# Validation de la lisibilité et de la rotation des combats

Demande : `../documents/my_request/request_model.md`, depuis la racine de l’application.

Base : `603e7d9b1abc843be662812c07ea1ff84b8c41ae`.

Plan : [2026-11-14-20h10-feature-combat_view_clarity.md](../superpowers/plans/2026-11-14-20h10-feature-combat_view_clarity.md).

Les valeurs détaillées, scénarios exécutés et empreintes des sources sont dans [combat-view-results.json](combat-view-results.json). Les journaux, scripts de reproduction et profils CPU complets restent dans `../documents/validation/combat-readability/`, depuis la racine de l’application.

## Comportement livré

- Les deux flèches font tourner la présentation du plateau par pas de 90°. Les quatre vues restent isométriques ; le HUD reste plat. La rotation conserve les coordonnées logiques, la sélection, le zoom et l’état du combat. Elle est verrouillée pendant les animations et les résultats.
- Santé actuelle/maximale, poison et améliorations sont regroupés par unité. Les étiquettes restent au premier plan et permettent de sélectionner ou cibler une unité masquée par un décor. Les cases légales conservent un centre directement cliquable.
- Si aucun emplacement ne reste disponible, une rubrique dépliable dans la liste existante des unités conserve identité, camp, coordonnées, PV, effets et améliorations. Elle est défilable et utilisable avec Tab, Entrée et Échap, y compris à 800 × 500 px.
- Les survols restent stables pendant l’affichage des prévisions. Les étiquettes évitent les panneaux et les repères de protection ; elles se replacent quand la liste d’unités change de taille.
- Les arbres du trajet d’escorte sont limités à leur propre empreinte au sol : leur feuillage ne masque plus le repère de la case précédente. Ce défaut de visibilité a également été reproduit sur la base d’origine. Les unités restent devant le trajet et les règles de terrain restent identiques.
- Les déplacements, poussées, projectiles, orientations des sprites et surcouches utilisent la même transformation de vue. Les extrémités des tirs longs restent dans leur case source/cible. Aucun nouvel artwork, aucune dépendance et aucune règle de combat n’ont été ajoutés.

Les 18 captures fournies ont été examinées. La simplification conserve les informations de combat et leur lecture accessible, ainsi que les réglages audio, le déploiement, l’annulation, les commandes tactiles et clavier.

## Vérifications

| Domaine | Preuve |
| --- | --- |
| Tests et outils | `pnpm test` : 53 tests Node réussis, 1 test de signal audio optionnel déjà ignoré ; suites TypeScript existantes exécutées. `pnpm lint` et `pnpm build` réussis. |
| Navigateur | 20 scénarios Chrome réussis, dont sélection, arrivées, HUD, objectifs, prévisions, mouvement, combats, soutien, déploiement, audio et performance. |
| Mouvement réduit | 5 scénarios réussis : lisibilité, rotation, indicateurs, poison et objectifs. |
| Quatre vues | Carte rectangulaire, clics logiques, clavier, focus, quatre tours complets, rotations opposées, déplacements, vraies poussées et grenades avec dégâts directs/collatéraux. |
| Entrées natives | Survol réel : 1 entrée, 0 sortie parasite, prévision stable pendant 30 échantillons. Clic souris, appui long tactile et Tab/Entrée/Échap vérifiés. |
| Panneau redimensionné | Ouverture d’une liste faisant passer le panneau de 140 à 380 px : 20 étiquettes potentiellement couvertes, aucune après repositionnement. |
| Simulation | 48 combinaisons objectif/difficulté/terrain, 877 actions : prévisions, résultats et état complet exactement identiques à la base ; prévisions sans mutation du jeu. |
| Relecture | Relecture indépendante, corrections vérifiées en échec puis réussite ; aucun blocage concret restant. |

Les tests dépendant du DOM vérifient les étiquettes réellement affichées. Le test isométrique conserve les contrôles de projection au centre et aux bords des cases, vérifie l’identité de tout contrôle au premier plan et exige un point au sol directement accessible. Un contrôle supplémentaire vérifie le centre de chaque case légale, et les entrées natives vérifient l’action des étiquettes.

## Mesures comparatives

Environnement : Apple M2, macOS arm64, Node 24.3.0, pnpm 10.20.0, Chrome headless 158.0.8127.36. Audio rendu inaudible côté navigateur. Base et version finale exécutées successivement dans le même navigateur isolé, sans autre test lourd pendant les mesures.

### Rendu et caméra

Carte 10 × 12, 5 alliés et 24 ennemis, PV normaux, fenêtre de 800 px de haut. Dix rafraîchissements de préparation, puis cent rafraîchissements complets avec mouvements de caméra. Aucune intention ennemie n’est enregistrée dans ce scénario pour isoler le coût du rendu. Cette boucle de stress n’est pas une mesure des FPS habituels du jeu.

| Mesure | Avant | Après |
| --- | ---: | ---: |
| Rendu moyen, largeur 1200 px | 26,78 ms | 7,50 ms |
| Rendu moyen, largeur 390 px | 47,55 ms | 8,96 ms |
| Image au 95e percentile, 1200 px | 66,7 ms | 66,7 ms |
| Image au 95e percentile, 390 px | 116,7 ms | 50,1 ms |
| Tâches longues observées, 1200 / 390 px | 59 / 98 | 0 / 0 |

La mise en page remplace la recherche combinant toutes les positions horizontales, verticales et tous les obstacles par un balayage des intervalles occupés. Un seul groupe de statut remplace plusieurs placements indépendants. Les lectures géométriques sont regroupées, les contrôles réutilisés et les mises à jour de défilement regroupées par image.

Le benchmark de jeu actif existant, avec 7 unités et 20 actions, mesure 59,30 FPS après changement, contre 59,47 avant ; son temps d’image au 95e percentile est de 16,7 ms après, contre 16,8 ms avant. Il ne prouve pas le même débit dans tous les combats.

Le heap JS final de la scène dense est supérieur d’environ 0,16–0,18 Mio avec les nouveaux contrôles. Sa variation pendant les cent rafraîchissements reste comparable avant/après : environ 0,16–0,17 Mio. Les valeurs DOM et JS sont conservées séparément dans le JSON ; aucune conclusion générale sur les fuites mémoire n’est déduite de cette seule série.

### Simulation de combat

Deux préparations puis huit mesures par version, ordre alterné dans le même processus. Le scénario garde 24 ennemis et 5 alliés avec 1000 PV artificiels pour éviter une victoire prématurée. Le second scénario utilise une véritable mission mini-boss de difficulté 3, complétée à 24 ennemis. Ce sont des tests de stress CPU, séparés du rendu et de l’audio natif.

| Mesure | Avant | Après |
| --- | ---: | ---: |
| Tour CPU moyen, scénario dense | 1191,6 ms | 452,7 ms |
| Appel de simulation au 95e percentile | 131,1 ms | 44,1 ms |
| Tour CPU moyen, mini-boss dense | 1382,3 ms | 737,8 ms |
| Appel mini-boss au 95e percentile | 165,0 ms | 82,3 ms |

`updateResult()` parcourt les cellules directement pour collecter les unités, au lieu de construire plusieurs tableaux intermédiaires. Pour les missions sans objectif explicite, la recherche d’un bâtiment survivant s’arrête au premier résultat. Les prédicats, l’ordre des unités et les règles de victoire restent identiques.

Des pics restent possibles : le plus long appel du stress mini-boss atteint 278,5 ms après changement. Les gains moyens et au 95e percentile ne constituent pas une garantie de disparition de toutes les saccades.

### Audio

Les appels JS ont été mesurés et la réutilisation contrôlée : 14 clips SFX, 4 voix simultanées au maximum, décodage BGM mis en cache et source non redémarrée inutilement. Les tests Chrome vérifient les réglages, les pistes natives et leurs transitions, avec sortie navigateur muette. Aucun goulot audio confirmé ne justifie de changement du moteur audio. Le mixeur natif et la latence du périphérique n’ont pas été profilés.

## Cases noires : investigation, sans correction revendiquée

Avant modification : 18 configurations de pan/zoom et 1572 échantillons de terrain dégagé. Après : 72 configurations couvrant quatre orientations, deux tailles d’écran et les zooms 50/100/200 %, avec 6328 échantillons. Aucun pixel de terrain noir détecté hors objets, jauges et HUD.

Vingt-quatre captures supplémentaires pendant des zooms et déplacements actifs ont été inspectées visuellement ; aucun bloc noir observé. L’état complet du combat reste identique après ces manipulations.

L’anomalie rapportée n’est donc pas reproduite dans ces conditions. Ces résultats headless ne prouvent pas sa disparition sur le poste d’origine. Une vidéo ou un scénario précis, avec version du navigateur et conditions graphiques du poste concerné, serait nécessaire pour isoler un défaut persistant. Aucun contournement GPU spéculatif n’a été ajouté.

## Captures

| Comparaison | Bureau | Écran étroit |
| --- | --- | --- |
| Avant | [29 unités](../screenshots/combat-view/before-desktop.png) | [390 px](../screenshots/combat-view/before-narrow.png) |
| Après | [Statuts regroupés](../screenshots/combat-view/after-desktop.png) | [390 px](../screenshots/combat-view/after-narrow.png) |

[Vue 0°](../screenshots/combat-view/rotation-0.png), [90°](../screenshots/combat-view/rotation-90.png), [180°](../screenshots/combat-view/rotation-180.png), [270°](../screenshots/combat-view/rotation-270.png).

[24 captures en mouvement](../screenshots/combat-view/camera-motion.png). [Repli de saturation forcé pour validation clavier](../screenshots/combat-view/overflow.png).

## Reproduction locale

Depuis l’application : `pnpm test`, `pnpm lint`, `pnpm build`, puis `pnpm test:browser` pour démarrer les fixtures. Ouvrir les scénarios `tests/board-rotation.html`, `tests/combat-clarity.html` et les scénarios existants répertoriés dans le JSON avec Google Chrome muet. Vérifier leur résultat final ; le serveur seul ne constitue pas une réussite.

Depuis le workspace, les scripts `browser-checks.mjs`, `dense-profile.mjs`, `simulation-compare.mjs`, `simulation-objective-equality.mjs`, `camera-checks.mjs` et les vérifications d’entrées natives se trouvent dans `documents/validation/combat-readability/`. Les comparaisons utilisent le checkout de base séparé sur le port 5175 et la version finale sur le port 5174.

Intégration locale sur `main` : squash effectué, branche de plan conservée. Vérification finale réussie : `pnpm test` (53 réussis, 1 test audio optionnel déjà ignoré), `pnpm lint`, `pnpm build`, puis scénarios Chrome de lisibilité et de rotation. Les 17 empreintes des sources et tests correspondent aux versions des mesures et des vérifications complètes. Journaux : `main-test.log`, `main-lint.log`, `main-build.log` et `main-final-browser.json` dans le dossier de validation du workspace.
