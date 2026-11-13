# Objectif : ajouter le combat final BOSS

Implémente un objectif principal nommé **BOSS**, ainsi que sa progression dans la campagne et son accès en mode test. Lis d’abord les instructions du projet et les systèmes existants concernés. Réutilise leurs mécanismes et limite les changements au périmètre décrit ici.

## 1. Progression de la campagne

- Le BOSS ne doit jamais apparaître parmi les objectifs tirés aléatoirement.
- Dans une nouvelle partie, le combat final devient accessible après **20 combats terminés**, victoires et défaites comprises. Une défaite ne permet de continuer que si les règles existantes autorisent la poursuite de la partie.
- Compte chaque combat une seule fois, lors de sa résolution. Ouvrir une mission, quitter un écran ou recharger une sauvegarde ne doit pas augmenter le compteur.
- Avant ce seuil, conserve la sélection habituelle des missions.
- Dès que le compteur atteint 20, remplace tous les choix de mission par un seul choix : **BOSS**.
- Intègre cette progression à la sauvegarde existante et préserve la compatibilité avec les anciennes sauvegardes. Vérifie les données disponibles avant de choisir comment initialiser leur compteur.
- Une nouvelle partie remet cette progression à zéro.

## 2. Affichage sur la carte du monde

Ajoute en haut de l’écran un indicateur de progression :

- Une ligne de **20 petits ronds**, suivie d’une **tête de squelette** à droite, représentant le BOSS.
- La ligne et les ronds sont blancs au départ. Les étapes accomplies et les segments correspondants deviennent jaunes.
- Le nombre de ronds jaunes correspond au nombre de combats terminés, plafonné à 20.
- Prévois une indication textuelle accessible, par exemple « 12 / 20 combats avant le BOSS ».

Le rendu doit être élégant, sobre et lisible. Tout l’écran de carte du monde doit tenir dans la fenêtre, **sans défilement vertical**, y compris sur les tailles d’écran prises en charge. Réorganise ou redimensionne les éléments si nécessaire : ne masque aucune commande ni information pour obtenir ce résultat.

Conserve une interface plane, alignée sur l’écran. La carte jouable reste en **2D isométrique**, conformément aux instructions du projet.

## 3. Combat final

### Destruction progressive de l’arène

- Au début des tours complets **1, 3, 5, etc.**, annonce une vague de **1 à 3 cases aléatoires de la périphérie actuelle des cases restantes** comme menacées. La périphérie évolue avec les destructions pour que l’arène rétrécisse progressivement vers le centre.
- À chaque vague, tire aussi aléatoirement le nombre de cases à détruire entre **1 et 3**, puis plafonne ce nombre au nombre de cases éligibles restantes. Le nombre et les positions sont fixés lors de l’annonce et conservés jusqu’à la destruction.
- Toutes les cases de cette périphérie sont éligibles, à l’exception des cases de rivière, de pont et de vide. Ces trois types de cases ne doivent jamais être sélectionnés pour la destruction.
- Les rivières et les ponts restent intacts, mais ne doivent pas bloquer la progression de la périphérie vers les cases destructibles de l’intérieur de l’arène.
- La destruction commence au début du **tour complet 2**, puis a lieu **tous les 2 tours complets**, aux tours **2, 4, 6, etc.** Chaque vague détruit les cases annoncées au tour précédent, après une phase d’action du joueur. Aucune destruction n’a lieu aux tours impairs.
- Lors de chaque vague de destruction, résous les pertes de toutes les cases concernées avant d’évaluer la fin du combat. Si le BOSS est mort, la victoire est prioritaire, même si toutes les unités du joueur sont également perdues dans cette vague.
- Chaque case menacée doit être clairement signalée pendant tout le délai précédant sa destruction, afin que le joueur dispose d’une possibilité réelle de réagir.
- Une case détruite devient inutilisable pour le déplacement et le placement. Son état doit être pris en compte par les déplacements, les poussées et l’IA.
- Une poussée vers une case déjà détruite est bloquée et inflige **1 PV de dégât** à l’unité poussée, y compris au BOSS. L’unité reste sur la dernière case valide sans entrer dans le vide ; elle est perdue si ses PV atteignent zéro.
- Toute unité présente sur une case au moment de sa destruction est perdue, selon le mécanisme existant de noyade ou de perte d’unité. Cette règle concerne aussi les ennemis et le BOSS ; son immunité aux rivières ne constitue pas une immunité à la destruction du terrain.
- Ne sélectionne jamais deux fois la même case dans une vague, ni une case déjà détruite. S’il reste moins de cases éligibles que le nombre prévu pour la vague, sélectionne uniquement celles qui restent. S’il n’en reste aucune, aucune destruction n’a lieu.
- Réutilise les mécanismes de tours, d’avertissement visuel et de perte d’unité existants lorsqu’ils conviennent.

### BOSS et escorte

- Le BOSS possède **50 PV** et une capacité de déplacement de **3 cases**.
- Il n’existe qu’une seule difficulté pour cet objectif.
- Son apparence doit reprendre un style cohérent avec le jeu actuel. Il doit paraître plus grand et plus puissant que les autres unités, sans compromettre la lisibilité du plateau. Une taille visuelle supérieure n’implique pas automatiquement une occupation de plusieurs cases.
- Le BOSS doit avoir un visuel propre, nettement distinct de chacun des 3 mini-boss, pour que le joueur identifie immédiatement qui est qui sur le plateau, y compris lorsqu’ils sont côte à côte.
- Il dispose des **3 attaques des mini-boss existants**. Identifie ces attaques dans le code et réutilise leurs règles, dégâts et effets ; n’invente pas de nouvelles attaques.
- Son IA choisit l’attaque et le déplacement adaptés à la situation, en tenant compte des cibles, de la portée et des dangers du terrain.
- Son IA évite les cases annoncées comme devant être détruites avant qu’il puisse les quitter, lorsqu’une solution sûre existe. Définis un comportement cohérent si aucune solution sûre n’existe.
- Il ne meurt pas lorsqu’il est poussé dans une rivière : il reste sur la case et peut en sortir avec son déplacement habituel, sans repositionnement automatique. Intègre cette exception aux règles existantes de poussée et de terrain, sans modifier le comportement des autres unités.
- Les **3 mini-boss existants** l’accompagnent et cherchent à le défendre. Réutilise leurs caractéristiques et comportements, en adaptant seulement ce qui est nécessaire à cet objectif.
- Toute nouvelle représentation visible sur la carte doit suivre `readme_flow_artwork.md` : artwork 2D, modèle de référence 2D, sprite de base isométrique 2D, puis animations cohérentes avec au maximum 4 images dessinées par animation.

### Fin du combat et de la partie

- La mort du BOSS déclenche immédiatement la victoire finale et la fin de la partie, **quoi qu’il arrive au reste des unités** : même si des mini-boss sont encore présents ou si la dernière unité du joueur meurt simultanément. Cette victoire a priorité absolue sur toute condition de défaite.
- La destruction de toutes les unités du joueur engagées dans le combat déclenche une défaite uniquement si le BOSS est encore vivant après la résolution du même événement ou de la même vague.
- Après une défaite contre le BOSS, retourne à la carte du monde si des unités restent en réserve dans le groupe. Seul le BOSS reste disponible pour une nouvelle tentative ; la progression ne repart pas à zéro.
- Si aucune unité ne reste en réserve, la défaite contre le BOSS entraîne un **game over en défaite**. Il faut commencer une nouvelle partie.
- Cette priorité à la victoire s’applique à tout événement simultané, y compris une vague de destruction du terrain, indépendamment de l’ordre de traitement des cases ou des unités. Elle est propre à l’objectif BOSS et ne modifie pas les règles des autres objectifs.

## 4. Mode test

- Permets de sélectionner directement l’objectif **BOSS** dans le mode test, sans devoir terminer 20 combats.
- Le mode test doit permettre de vérifier l’escorte, les attaques, les déplacements, la destruction du terrain et les conditions de victoire et de défaite.
- Un combat en mode test ne doit pas modifier la progression d’une campagne sauvegardée.

## 5. Méthode et critères de validation

Avant les modifications :

- Examine la sélection des objectifs, la résolution des combats, les sauvegardes, la carte du monde, les mini-boss, les tours, les déplacements et les règles de noyade.
- Établis la référence avec les tests existants et repère les fonctionnalités affectées. Préserve les contrôles, réglages, informations, retours visuels et sonores, ainsi que l’accessibilité.
- Pose uniquement les questions qui bloquent réellement l’implémentation. Avance sur les parties indépendantes pendant leur clarification.

Vérifie au minimum :

- La progression après une victoire et après une défaite permettant de continuer ; l’absence de double comptage ; la remise à zéro et la sauvegarde/reprise.
- La transition de 19 à 20 combats et l’exclusivité du choix BOSS ensuite.
- L’accès direct en mode test et son isolation de la sauvegarde de campagne.
- L’annonce préalable des cases, leur sélection en périphérie en excluant les rivières, les ponts et le vide, leur destruction et la perte des unités présentes.
- La progression de la destruction vers l’intérieur malgré les rivières et les ponts indestructibles, ainsi que les poussées vers une case déjà détruite : déplacement bloqué, 1 PV de dégât et perte de l’unité si ses PV atteignent zéro, BOSS compris.
- La première destruction au tour complet 2, puis une vague de 1 à 3 cases tous les 2 tours complets, annoncée au tour précédent ; le tirage aléatoire du nombre de cases à chaque vague, sa limitation au nombre de cases éligibles restantes, la conservation des cases annoncées jusqu’à leur destruction et l’absence de destruction aux tours impairs.
- Les 3 attaques, l’escorte, l’évitement des dangers et l’immunité du BOSS à la noyade en rivière.
- L’identification immédiate du BOSS parmi les 3 mini-boss grâce à son visuel distinct, tout en conservant un style cohérent avec le jeu actuel.
- La victoire dès la mort du BOSS, y compris si la dernière unité du joueur meurt dans le même événement ou la même vague, quel que soit l’ordre de traitement ; la défaite uniquement si le BOSS survit, la nouvelle tentative avec des unités en réserve et le game over en défaite sans réserve.
- La lisibilité de la progression et l’absence de défilement vertical sur la carte du monde aux tailles d’écran prises en charge.

Ajoute des tests ciblés pour les comportements non couverts. Exécute `pnpm test`, `pnpm lint` et `pnpm build` depuis `nano-tactic-game-board-front/`. Pour les scénarios navigateur concernés, utilise **Google Chrome**, vérifie leurs résultats et inspecte le rendu ; lancer le serveur seul ne valide pas ces scénarios.

À la fin, résume les changements, les vérifications réellement effectuées et les éventuelles limites restantes. Ne supprime ni n’affaiblis les assertions de comportement pour faire passer les tests.
