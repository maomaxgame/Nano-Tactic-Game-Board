# Première découverte de la caserne et de la clinique — plan

> **For agentic workers:** Use superpowers:executing-plans to implement this plan task-by-task after an explicit implementation request. Follow TDD and preserve existing behavior assertions.

**Goal:** Regrouper visuellement les services avec la caserne au-dessus de la clinique et rendre immédiatement perceptible leur première apparition sur la carte du monde, avec une indication visible de leur emplacement et de leur utilité.

**Branch:** `maxime_a/2026_11_11/23h30_feature_improve_service_discovery`

**Base commit:** `4ecfbd36854303b82726ebba38ad30c38c33b381`

**Architecture:** Renforcer `revealServices()` et son nettoyage existant dans `world-map-screen.ts`, avec les styles de présentation dans `world-map.css`. Réutiliser les marqueurs, le statut accessible, le compteur de combats et le drapeau persistant `servicesRevealed`. Ne créer ni contrôleur générique ni nouveau format de sauvegarde.

**Tech Stack:** TypeScript, CSS, Web Animations API, Vite, pnpm 10.20.0, tests navigateur dans Google Chrome.

**Spec:** Demande du 11 novembre 2026 dans la conversation : « améliorer l'affichage des animations de la premiere fois que le joueur découvre sur la map-monde clinique et caserne, je veux que le joueur soit visuellement au courant de l'apparition sur la map-monde de la clinique et de la caserne ».

Complément demandé : « sur la map-monde mettre la position de la caserne en haut de la clinique pour que le joueur voit plus facilement les 2 batiments (clinique et caserne) ».

## État actuel et intention

Les services sont débloqués après le premier combat terminé, victoire ou défaite. La caserne apparaît avant la clinique, par deux animations successives de 360 ms. Leur statut textuel est réservé aux lecteurs d’écran par `sr-only`. Le joueur peut donc manquer une apparition très courte sans message visible.

La demande porte sur la perception de cette première découverte. Elle ne demande pas de modifier les conditions de déblocage, les services ou les règles de campagne.

## Disposition des deux services

- Placer la caserne **au-dessus de la clinique** sur la carte du monde. Cette relation est une demande explicite, applicable aussi après l’animation et lors des prochaines visites.
- Proposition de placement : les regrouper dans un même groupe sur le côté gauche de la carte, en conservant exactement la clinique à sa position initiale (`left:13%;top:31%`). La caserne est placée au-dessus, à `left:15%;top:16%`, sur la terre claire. Ne plus laisser la caserne à droite d’Hélion.
- Garder assez d’espace entre les deux marqueurs pour que chaque pictogramme et son libellé soient distincts. Ne pas déplacer la clinique pour espacer les marqueurs. Placer le libellé de la caserne à droite de son pictogramme pour conserver la lisibilité sur mobile sans masquer la clinique. Ne pas déplacer les six capitales.
- L’ordre spatial doit rester caserne en haut, clinique en bas à 1280×720, 640×360 et 320×480. Aucun libellé, halo ni marqueur ne doit masquer l’autre service ou une mission voisine.
- Conserver les mêmes boutons, noms accessibles, commandes et panneaux : seul l’emplacement et la présentation de leur découverte changent.

## Proposition visuelle et hypothèses

Les choix ci-dessous sont des propositions de réalisation ; l’utilisateur n’a pas imposé d’effet, de texte ou de durée exacte.

1. **Caserne mise en évidence pendant 1 600 ms.** Son marqueur apparaît avec un léger agrandissement et deux pulsations finies d’un halo contrasté. Un message visible annonce « Caserne découverte — recrutez de nouvelles unités. » La clinique reste masquée pendant cette première phase, comme actuellement.
2. **Clinique mise en évidence pendant 1 600 ms.** La caserne reste visible. Même traitement sur le marqueur de la clinique, avec « Clinique découverte — soignez vos unités blessées. »
3. **Récapitulatif pendant 1 600 ms.** Les deux services restent à leur taille normale. Message : « Caserne et clinique disponibles sur la carte. » Le message se retire ensuite ; les marqueurs et leur légende restent visibles.

Durée cible : environ 4,8 secondes pour l’ensemble. La séquence reste non bloquante : aucun dialogue obligatoire, bouton de validation, déplacement de caméra, son ou verrouillage des commandes. Le focus n’est pas déplacé automatiquement. Les interactions existantes restent disponibles ; ouvrir une fiche ou un service retire la notification si elle gêne le contenu, sans masquer un service déjà découvert ni rejouer la séquence.

Le message est un élément plat, lisible, borné à la zone de carte et sans changement de taille du plateau. Il ne doit pas masquer un marqueur, un libellé ou un contrôle. Réutiliser `#world-service-status` et son `role="status"` / `aria-live="polite"` ; rendre son contenu temporairement visible sans créer deux annonces vocales concurrentes. Les textes visibles expliquent l’usage des services, sans détail technique.

Avec `prefers-reduced-motion: reduce`, afficher immédiatement les deux services et le même récapitulatif visible pendant 4,8 secondes, sans zoom, pulsation ni fondu. Conserver l’annonce accessible et la mémorisation de la découverte.

## Contraintes globales

- Travail limité au workspace `nano-tactic-board-game`, Git local uniquement, aucune nouvelle dépendance.
- Node.js `^20.19.0` ou `>=22.12.0`, pnpm 10.20.0 ; conventions TypeScript/CSS existantes.
- Respecter l’ordre caserne puis clinique, le déblocage après le premier résultat et le drapeau `servicesRevealed`, marqué dès le lancement comme actuellement.
- Une seule découverte par campagne, même après fermeture, retour, rechargement ou interruption de l’animation. Une nouvelle campagne conserve son comportement actuel de remise à zéro.
- Fermer la carte doit annuler animations et temporisations de cette séquence, retirer halo et notification et empêcher toute continuation tardive après réouverture.
- Conserver les sauvegardes version 3, leur fonctionnement en mémoire, les avertissements, les services du mode Test et l’isolation Test/campagne.
- Préserver achats, remboursements de clinique, capacités, soldes, sélection d’équipe, six choix de missions, navigation clavier et accessibilité.
- Conserver les positions des capitales et la carte entière sur desktop, petit écran et paysage court. Repositionner uniquement la caserne selon la disposition ci-dessus, avec leurs libellés lisibles. La notification ne crée pas de défilement horizontal.
- Réutiliser l’art des services ; les halos sont des effets d’interface CSS. Aucun nouvel objet de carte, sprite, changement d’art, vue top-down ou modification de projection tactique.
- Implémentation explicitement autorisée par « ok implement ». L’utilisateur demande un seul commit final sur `main`, incluant les ajustements de position.

## Fichiers et chemins d’appel

```text
src/main.ts : openWorldMap()
  src/world-map-screen.ts : open()
    revealServices()
      PlayerProgress.servicesUnlocked / servicesRevealed
      PlayerProgress.markServicesRevealed()
    stopServiceReveal() : fermeture / réouverture
```

- Modifier `src/world-map-screen.ts` : coordonnées des services pour placer la caserne au-dessus de la clinique, statut visible, phases de découverte, animations finies et nettoyage commun des classes/animations/temporisations.
- Modifier `src/world-map.css` : notification lisible, halo discret mais perceptible, variantes mobile et réduction des animations. Ne modifier les styles existants que pour placer ces éléments sans chevauchement.
- Étendre `tests/services.html` et, si nécessaire, `tests/services-fixture.html` : tests de découverte isolés sur les vrais composants, contrôle des étapes et états interrompus.
- Dans `tests/services.html`, remplacer l’attente de position fixe `left:86%;top:31%` à droite d’Hélion par des assertions sur la nouvelle disposition verticale ; garder la vérification du pictogramme et les garanties de lisibilité, d’absence de chevauchement et de recadrage.
- Étendre `tests/services-integration.html` : découverte après résultat réel et absence de rejeu après rechargement.
- Réutiliser `tests/clinic.html`, `tests/world-map.html`, `tests/world-map-viewport.html`, `tests/world-map-progression.html` et `tests/campaign.html` pour les garanties de non-régression. Aucun changement prévu dans leurs assertions métier.
- Réutiliser `src/player-progress.ts` et ses tests sans changement de modèle ; ne les modifier que si une régression démontrée l’impose.

## Review Focus

- Le joueur doit voir simultanément un texte explicite et le marqueur correspondant, pas uniquement un effet décoratif.
- Fermeture pendant la première ou la seconde phase : aucune temporisation orpheline, animation fantôme ni clinique qui réapparaît hors écran.
- Lecture réduite des animations : les deux services sont immédiatement utilisables et la notification reste visible, sans animation active.
- À 320×480 et 640×360, la notification et les halos ne masquent ni services ni missions et ne coupent pas les libellés.
- La caserne reste au-dessus de la clinique et les deux services se repèrent ensemble, y compris quand les six missions sont proposées et après la fin de la découverte.
- Réouverture, rechargement et mode Test : pas de rejeu de découverte, pas de modification du portefeuille ou de la progression de campagne.

## Task 1: Disposition et révélation visibles et accessibles

**Interfaces:** Conserver `createWorldMapScreen(...)`, `open(...)`, `close()` et les API de PlayerProgress. Étendre uniquement le cycle de révélation interne ; réutiliser `revealSerial` pour invalider les étapes annulées et gérer explicitement toute temporisation de notification.

- [x] **Établir la référence avant modification.** Exécuter `pnpm test`, `pnpm lint`, `pnpm build`, puis `pnpm test:browser`. Ouvrir dans Google Chrome `tests/services.html` et `tests/services-integration.html`, vérifier leurs PASS et inspecter la découverte actuelle.
- [x] **Écrire le test de disposition en échec.** Sur les trois formats, comparer les coordonnées réelles : caserne légèrement à droite de la clinique, selon le dernier ajustement demandé, caserne entièrement au-dessus et légèrement à droite de la clinique avec un espace visible, pictogrammes et libellés dans la carte et sans chevauchement. Vérifier aussi cette disposition après fermeture/réouverture et avec six offres de mission. Le test doit échouer sur la disposition actuelle, où les deux services sont à la même hauteur et de part et d’autre de la carte.
- [x] **Écrire les tests en échec.** Dans `tests/services.html`, vérifier un message visible correspondant à la caserne pendant sa phase, puis à la clinique, une mise en évidence temporaire du bon marqueur, la fin complète sans effet persistant et le focus inchangé. Ne pas remplacer les assertions existantes d’ordre, de mémorisation, d’achat ou de réduction des animations.
- [x] **Couvrir les interruptions.** Fermer pendant chaque phase, attendre au-delà de la séquence ou terminer les animations contrôlables, rouvrir, puis vérifier les deux services visibles, aucune notification/animation tardive et aucun rejeu. Vérifier aussi l’ouverture d’une fiche ou d’un panneau pendant la découverte sans blocage ni reprise erronée.
- [x] **Couvrir l’accessibilité et la géométrie.** Tester le message visible à 1280×720, 640×360 et 320×480, absence de débordement et de chevauchement avec les marqueurs, clavier utilisable, préférence de réduction des animations avec zéro animation et récapitulatif lisible.
- [x] **Observer RED dans Google Chrome.** Le nouveau test doit échouer parce que le message actuel n’est pas visible ou que la mise en évidence attendue manque, sans erreur de fixture ni attente arbitraire. Utiliser les animations du navigateur pour synchroniser les étapes quand possible.
- [x] **Implémenter la proposition.** Repositionner la caserne au-dessus de la clinique en réutilisant les marqueurs ; conserver la clinique à 13%/31% et adapter seulement le libellé de la caserne pour la lisibilité. Réutiliser le statut existant, réaliser les trois phases aux durées indiquées et leur variante sans mouvement, puis centraliser leur nettoyage dans `stopServiceReveal()`. Garantir des animations finies et aucun déplacement automatique du focus.
- [x] **Observer GREEN.** Relancer les scénarios modifiés jusqu’à résultat terminal PASS, inspecter visuellement desktop/mobile et confirmer fermeture/réouverture sans résidu. Commit : `feat: highlight first world service discovery`.

## Task 2: Intégration et livraison

**Interfaces:** Aucune nouvelle API de jeu, configuration, export ou dépendance.

- [x] Étendre le parcours réel `tests/services-integration.html` pour vérifier annonce visible après le premier combat, services utilisables et mémorisation après rechargement. Garder les tests de campagne et Test isolés.
- [x] Exécuter `pnpm test`, `pnpm lint` et `pnpm build`, puis ouvrir les scénarios Chrome : `tests/services.html`, `tests/services-integration.html`, `tests/clinic.html`, `tests/campaign.html`, `tests/world-map.html`, `tests/world-map-viewport.html` et `tests/world-map-progression.html`. Résultat attendu : PASS pour chacun, aucune garantie métier supprimée.
- [x] Capturer dans `docs/screenshots/` les deux phases de découverte et le rendu mobile ; consigner commandes, résultats et revue dans `docs/validation/service-discovery.md`.
- [x] Effectuer une revue indépendante de la branche, corriger les problèmes importants avec une régression observée RED→GREEN, puis garder la suite au vert.
- [x] Après autorisation d’implémentation, suivre `readme_flow_implement.md` : intégrer le dernier `main` local, refaire les contrôles, squash merge local, vérifier le résultat sur `main` et conserver la branche.

## Critères d’acceptation

La caserne est placée **au-dessus de la clinique**, les deux services sont visibles ensemble et leurs libellés restent distincts sur tous les formats testés. La première découverte indique clairement **quel service apparaît, où il se trouve et à quoi il sert**, avec assez de temps pour le percevoir. Les deux services restent ensuite disponibles. La découverte ne se rejoue pas pendant la même campagne ; aucune animation ne survit à la fermeture de la carte. Les informations restent visibles sans mouvement pour les joueurs ayant réduit les animations. Tous les contrôles et informations existants restent utilisables, y compris sur petit écran.

## Vérification de ce plan

Plan relu contre la demande et les fonctions/tests actuels. Les durées et effets sont identifiés comme propositions, sans les présenter comme des choix déjà approuvés par l’utilisateur. Aucun code produit, test, dépendance ou sauvegarde modifié pendant la planification.
