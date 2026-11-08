# Demande — combat, suivi des unités et déploiement initial

## Objectif et périmètre

Implémente les changements ci-dessous dans `nano-tactic-game-board-front/`, en respectant les instructions `AGENTS.md` applicables et le workflow `readme_flow_plan.md`.

Conserve les fonctionnalités, contrôles, réglages, informations, retours visuels et sonores et l'accessibilité existants. La carte reste en 2D isométrique ; le HUD et les panneaux restent plats et alignés sur l'écran. Réutilise les composants, règles et illustrations existants autant que possible.

Avant l'implémentation, vérifie les règles dans le code et les tests. Si une ambiguïté supplémentaire apparaît, cherche d'abord la réponse dans le projet, puis soumets-moi les points restants tout en avançant sur les parties indépendantes déjà définies.

## 1. Grenadier — viser une case dans sa portée

Le Grenadier doit pouvoir tirer sur n'importe quelle case de la carte située dans sa portée, même sans unité ennemie ni bâtiment sur cette case.

- Autoriser notamment le ciblage d'une case vide ou d'un élément de terrain.
- Conserver la portée, la zone d'explosion, les dégâts, les effets de terrain et les règles de dégâts collatéraux existants, sauf changement explicitement demandé ici.
- Adapter le ciblage, la prévisualisation et la confirmation du tir aux cases sans cible ennemie, à la souris comme au clavier et au tactile.
- Un tir valide consomme l'action habituelle ; une tentative hors portée ne consomme rien.

## 2. HUD — liste des unités et unité sélectionnée

Afficher les unités du joueur pour identifier rapidement celles qui peuvent encore jouer.

### Références visuelles

S'inspirer de l'organisation d'Into the Breach dans les captures suivantes, situées à côté de ce fichier :

- Avec unité sélectionnée : [capture 19.52.10](<../../../../documents/my_request/Capture d’écran 2026-11-08 à 19.52.10.png>).
- Sans unité sélectionnée : [capture 19.53.54](<../../../../documents/my_request/Capture d’écran 2026-11-08 à 19.53.54.png>).

La liste des unités se situe à gauche ; le panneau de l'unité sélectionnée se situe en bas à gauche. Reprendre cette hiérarchie en l'adaptant au style du jeu, sans importer les mécaniques propres au jeu de référence.

### Informations et comportement

- Garder la liste visible lorsqu'aucune unité n'est sélectionnée.
- Identifier clairement l'unité sélectionnée dans la liste et afficher ses informations dans le panneau inférieur gauche.
- Sans sélection, ne pas laisser affichées les informations de la précédente unité sélectionnée.
- Pour chaque unité, distinguer séparément l'état du déplacement et celui de l'action : disponible ou utilisé/indisponible selon les règles du jeu.
- Ne pas dépendre uniquement de la couleur pour communiquer ces états ; conserver une information accessible au clavier et aux lecteurs d'écran.
- Après un déplacement confirmé, mettre à jour immédiatement son état de déplacement.
- Après l'annulation effective de ce déplacement, rétablir immédiatement l'indication « peut se déplacer » pour cette unité.
- Un simple aperçu ou une tentative invalide ne doit pas modifier ces états. Une attaque doit refléter les règles existantes de consommation des actions, y compris du déplacement restant.
- Synchroniser l'affichage avec les changements de tour, les destructions d'unités et le redémarrage. Préserver l'accès aux autres éléments du HUD sur petit écran.

## 3. Poussée — collision d'un ennemi avec un allié

Lorsqu'une unité du joueur pousse une unité ennemie contre une unité alliée au joueur :

- L'unité alliée qui bloque la destination ne subit aucun dégât de collision.
- L'unité ennemie poussée subit 1 PV de dégât de collision, comme si l'allié la frappait.
- Ce dégât de collision s'ajoute aux éventuels dégâts directs de l'attaque, selon leur ordre de résolution existant.

Appliquer la règle symétrique lorsque l'ennemi pousse une unité du joueur contre une unité de son propre camp : l'unité ennemie qui bloque reste indemne et l'unité du joueur poussée perd 1 PV de collision.

Le terme « allié » est défini par rapport au camp qui effectue la poussée. Si l'unité poussée et l'unité bloquante appartiennent au même camp, chacune subit toujours 1 PV de dégât de collision. Conserver les autres règles de collision et de déplacement forcé, notamment pour les bâtiments, obstacles, bords de carte et l'eau.

## 4. Équilibrage des unités

Les valeurs suivantes sont des valeurs absolues, exprimées en cases de déplacement par tour et en PV maximum :

| Unité | Déplacement | PV maximum |
| --- | ---: | ---: |
| Cutter | 5 cases | 5 PV |
| Pusher | 4 cases | 10 PV |
| Rifle | Inchangé | 7 PV |
| Grenadier | 2 cases | 6 PV |

Conserver les autres caractéristiques non modifiées par cette demande. Les portées affichées, déplacements possibles et informations d'unité doivent correspondre aux valeurs réellement utilisées par le moteur.

Les unités d'un même type utilisent les mêmes caractéristiques dans les deux camps. Appliquer les nouveaux PV maximum et déplacements aux unités du joueur comme aux unités ennemies correspondantes, y compris aux renforts.

## 5. Rifle — tir en ligne et blocage

Le Rifle doit tirer depuis sa position dans l'une des quatre directions orthogonales de la grille : haut, bas, gauche ou droite. Les diagonales sont interdites. Le tir suit la ligne passant par la case visée, jusqu'au premier élément rencontré ou, en l'absence de blocage, jusqu'au bord de la carte.

- La première unité ou le premier bâtiment rencontré reçoit les dégâts et arrête le tir, même si l'impact le détruit. Aucun élément situé derrière ne reçoit de dégâts de ce tir.
- Les montagnes bloquent également le tir. Les autres terrains seuls, notamment les forêts, ne le bloquent pas. Conserver les règles existantes de résistance et de destruction des éléments touchés.
- La portée du tir est déterminée par le premier blocage ou le bord de carte, sans la limite de distance actuelle du Rifle.
- La prévisualisation et la résolution effective doivent montrer et appliquer la même trajectoire et le même blocage.

## 6. Début de partie — apparition, placement, premier tour

Au démarrage d'une nouvelle partie, respecter cet ordre :

1. Jouer d'abord l'animation d'apparition des ennemis.
2. Permettre au joueur de choisir et de modifier librement la position de départ de chacune de ses unités dans sa zone de départ à gauche du terrain.
3. Une fois toutes les unités placées sur des cases valides, permettre de valider avec le bouton « Commencer », puis faire jouer les ennemis en premier.
4. Donner ensuite la main au joueur et poursuivre l'alternance habituelle.

Réutiliser la zone de départ actuelle à gauche, définie dans le générateur par les premières `Math.ceil(columns / 4)` colonnes de la grille : trois colonnes pour une carte de douze colonnes. Le repositionnement reste libre jusqu'à l'appui sur « Commencer ».

Pendant le placement, n'autoriser que des cases valides de cette zone, sans superposition d'unités. Ce placement initial ne consomme ni déplacement ni action de combat. Préserver le redémarrage et le mode de réduction des animations, qui doit conserver cet ordre et des retours lisibles.

## Vérification attendue lors de l'implémentation

Établir le résultat initial des tests, du lint et du build avant les changements. Réutiliser les tests existants et ajouter des vérifications ciblées pour les comportements non couverts, sans affaiblir les assertions existantes.

Vérifier au minimum :

- Grenadier : tir sur case vide dans la portée, refus hors portée et cohérence de la prévisualisation avec les effets réels.
- HUD : affichage avec et sans sélection, états après déplacement, annulation, attaque, changement de tour et redémarrage.
- Collision : règle dans les deux sens, conservation des PV de l'unité protégée, perte de 1 PV pour chacune des deux unités d'un même camp et destruction correcte si le dégât de collision est létal.
- Statistiques : mêmes PV maximum et déplacements pour chaque type dans les deux camps, y compris pour les renforts ennemis.
- Rifle : quatre directions sans diagonale, portée jusqu'au bord, dégâts sur le premier élément rencontré, arrêt après impact même létal, blocage par montagne et passage à travers une forêt vide.
- Déploiement : ordre apparition → placement → « Commencer » → phase ennemie → joueur, respect de la zone gauche existante, repositionnement avant validation, refus des placements invalides et redémarrage sans état résiduel.

Exécuter `pnpm test`, `pnpm lint` et `pnpm build` depuis `nano-tactic-game-board-front/`. Lancer `pnpm test:browser`, ouvrir les scénarios pertinents dans Google Chrome et vérifier leurs résultats ainsi que le rendu sur ordinateur et petit écran. Un serveur démarré seul ne prouve pas que les tests navigateur passent.

Terminer par un résumé en français des changements, des vérifications effectuées et des éventuelles limites restantes.
