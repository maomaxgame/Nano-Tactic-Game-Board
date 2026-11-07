# Validation des corrections isométriques

## Comportements et causes

- **Ponts :** le tablier avait un niveau d'empilement supérieur au contexte transformé contenant l'unité. Le contenu vertical passe désormais au-dessus de son propre tablier. Les cases conservent leur ordre de profondeur sur le plateau.
- **Déplacements :** le sprite et sa barre de vie se déplacent dans un groupe temporaire indépendant. Seul ce groupe change de profondeur pendant le trajet ; le terrain et les ponts restent fixes. Le groupe est masqué à l'accessibilité, puisque le bouton de la case conserve déjà sa description et son accès clavier. Il est supprimé à la fin de la présentation ou lors d'un redémarrage.
- **Orientation :** l'ancien calcul utilisait un vecteur nul hors attaque, donnant la même orientation aux deux factions. Toutes les unités utilisent maintenant le déplacement projeté ou leur cible réelle ; les ennemis au repos utilisent leur intention existante. Sans cible, bleu regarde en bas à droite et rouge en bas à gauche. Les virages changent l'orientation du sprite sans retourner les barres de vie. Une poussée ne devient pas un déplacement volontaire de la victime.
- **Rendu :** chaque sélection et étape de combat remplaçait toutes les cases et redémarrait les sprites. Le rendu conserve maintenant les boutons et sprites inchangés, actualise les attributs et contenus modifiés, puis invalide le cache lors d'une nouvelle partie ou d'un changement de dimensions. Les poses, effets, sons, prévisions et contrôles restent actifs.

L'atlas existant conserve ses deux orientations par miroir horizontal. Une direction strictement verticale à l'écran utilise l'orientation par défaut de la faction ; aucune nouvelle vue dessinée n'a été créée.

## Environnement et protocole

Apple M2, 24 Gio de mémoire, macOS 15.7.5, Google Chrome 157.0.8103.38. Mesures avec mouvement normal, fenêtre de jeu de 1200 × 760 pixels CSS, densité de pixels 2, zoom initial 100 %, carte déterministe de 10 × 12 cases et sept unités initiales.

Ouvrir `http://127.0.0.1:5174/tests/performance.html` après `pnpm test:browser`. Le scénario effectue trois tours avec la même sélection des déplacements et attaques, puis les tours ennemis. Les deux échantillons comprennent 17 actions de commande et 118 appels au rendu. Les mesures commencent après le chargement et un échauffement d'une seconde. Les périodes de mouvement et combat, ainsi que leurs transitions, sont comptées séparément des périodes de planification.

Le temps par image vient de `requestAnimationFrame`. Le coût du rendu est mesuré autour de la vraie fonction `renderMap` par le serveur de fixtures uniquement. Un observateur compte les cases fixes supprimées et un autre les longues images d'animation. Les captures avec présentation ralentie sont exclues de ces mesures.

La référence utilisait le rendu initial avec la seule correction statique du pont (`e2cb8b1`). Elle atteignait déjà environ 60 FPS sur ce scénario : le ralentissement sous 30 FPS n'a pas été reproduit. Le coût évitable mesuré était la reconstruction complète du plateau, jusqu'à 14,9 ms au 95e percentile.

Les résultats complets sont conservés dans [isometric-before.json](./isometric-before.json) et [isometric-after.json](./isometric-after.json). Le bilan des mesures figure ci-dessous ; les preuves textuelles des scénarios Chrome sont également conservées dans ce dossier.

## Mesures finales

| Mesure | Avant | Après |
| --- | ---: | ---: |
| Durée de l'échantillon | 25,211 s | 24,792 s |
| FPS pendant les actions | 59,31 | 59,06 |
| Temps médian par image active | 16,7 ms | 16,7 ms |
| Temps p95 par image active | 17,5 ms | 17,5 ms |
| Image active la plus longue | 34,2 ms | 33,5 ms |
| Images actives au-dessus de 33,34 ms | 8 | 11 |
| Images actives au-dessus de 50 ms | 0 | 0 |
| Temps médian de `renderMap` | 8 ms | 4,5 ms |
| Temps p95 de `renderMap` | 14,9 ms | 7,7 ms |
| Appels de `renderMap` | 118 | 118 |
| Cases fixes remplacées | 14 160 | 0 |
| Longues images d'animation signalées | 0 | 0 |

Le coût médian du rendu baisse de 43,75 %, son p95 de 48,32 %. Le nombre d'images affichées reste proche de 60 FPS dans les deux versions ; les chiffres ne démontrent pas une hausse du FPS. La cible soutenue de 30 FPS est satisfaite dans ce scénario. Aucun blocage visuel reproductible ni intervalle d'image supérieur à 50 ms n'a été observé pendant l'échantillon final. La preuve brute de la lecture Chrome figure dans [chrome-performance-final.txt](./chrome-performance-final.txt). Le résultat final utilise le code `cc23274`, dont le rendu de jeu est celui de `fb8e798`.

## Captures visuelles

| État | Capture |
| --- | --- |
| Unités au repos, factions opposées | [rest.jpg](./images/rest.jpg) |
| Huit variantes unité/faction debout sur les ponts | [bridges.jpg](./images/bridges.jpg) |
| Virage sur un pont, sprite mobile et pieds au-dessus du tablier | [movement.jpg](./images/movement.jpg) |
| Ennemi tourné vers sa cible pendant la préparation d'attaque | [attack.jpg](./images/attack.jpg) |

Captures natives de Chrome, inspectées visuellement. Les modes `capture=movement` et `capture=attack` ralentissent uniquement la présentation des fixtures pour permettre la prise de vue ; ils ne modifient pas le jeu et ne sont jamais utilisés pour le benchmark. La capture de mouvement conserve aussi l'affichage du trajet tactique.

## Vérifications fonctionnelles

Lancer `pnpm test:browser`, ouvrir `/tests/browser-checks.html`, puis cliquer sur **Run browser scenarios**. Pour les mouvements réduits, activer `prefers-reduced-motion: reduce` dans le panneau Rendering de Chrome avant de démarrer et laisser DevTools ouvert. Les résultats enregistrés confirment la préférence réellement active. Le test audio `/tests/battle-feedback.html` se lance séparément avec son bouton natif.

| Scénario | Mouvement normal | Mouvement réduit |
| --- | ---: | ---: |
| Projection, zoom, ancrage, sprites et conservation du DOM | 11 groupes OK | 12 groupes OK |
| Orientation de tous les types et factions | 3 groupes OK | 3 groupes OK |
| Sorties de pont et ordre réel de peinture | 16 cas OK | 16 sorties instantanées OK |
| Tailles, bâtiments et barres de vie | 7 groupes OK | 7 groupes OK |
| Interactions et carte de combat | 13 groupes OK | 14 groupes OK |
| Prévisions de combat | 8 groupes OK | 8 groupes OK |
| Survol ennemi et clavier | 8 groupes OK | 8 groupes OK |
| Armes à distance, explosions et dégâts collatéraux | 7 groupes OK | 7 groupes OK |
| Tactiques ennemies | 4 groupes OK | 4 groupes OK |
| Missions, renforts et objectifs | 10 groupes OK | 10 groupes OK |
| Sons natifs, annulation, victoire, défaite et redémarrage | 10 groupes OK | 10 groupes OK |

Preuves : [Chrome normal](./chrome-normal.txt), [Chrome réduit](./chrome-reduced.txt), [audio normal](./chrome-audio-normal.txt), [audio réduit](./chrome-audio-reduced.txt). La préférence Chrome a ensuite été restaurée à **No emulation**.

Le test audio mélangeait involontairement survol et focus : son premier contrôle échouait aussi avec le code initial. Le jeu conserve la priorité du survol, comme l'exigent ses autres tests. Le scénario quitte maintenant explicitement le survol avant son contrôle clavier, sans supprimer ni assouplir les assertions de visibilité, de silence ou de lecture native.

## Régressions vérifiées pendant le développement

- Empilement sur le pont : échec observé avant le correctif, puis réussite pour les huit variantes unité/faction.
- Orientation sans cible : échec observé avant le correctif ; calcul des directions projetées et valeurs par défaut vérifiés aussi par les tests TypeScript.
- Conservation des boutons et sprites : échec observé avant optimisation, puis réussite lors des sélections et préparations d'attaque.
- Sortie arrière d'un pont : la revue indépendante a identifié un problème avec la profondeur de toute la case. Reproduit dans Chrome, puis corrigé par le groupe mobile indépendant. Les 16 sorties des quatre types dans les quatre directions vérifient l'ordre de peinture réel aux points de recouvrement entre sprite et tablier, ainsi que le nettoyage après mouvement.

## Limites des mesures

Le benchmark couvre un scénario actif représentatif sur cette machine, pas toutes les cartes autorisées jusqu'à 100 × 100 cases. Les mesures ne prouvent pas une fréquence minimale universelle sur d'autres machines ou pour toute charge possible. Aucun mode de vue, effet ou animation n'a été retiré pour améliorer le résultat. Aucun déploiement ni échange Git distant n'a été effectué.

## Commandes et intégration

`pnpm test` : 33 tests Node passent. `pnpm lint` et `pnpm build` passent. Les trois commandes ont aussi réussi après la fusion locale dans `main`, sur le commit `d846a1ab16b163d4d827a30a761756ca22f1b417`. La vraie page de jeu a été inspectée après cette fusion. La branche `maxime_a/2026_11_07/09h15_fix_isometric_rendering` est conservée ; aucun changement de jeu ne suit cette validation.

La revue indépendante a signalé le problème de profondeur en sortie arrière de pont ; sa régression a échoué avant correction puis les 16 cas ont réussi. Aucun autre point critique, important ou mineur n'a été laissé en attente.
