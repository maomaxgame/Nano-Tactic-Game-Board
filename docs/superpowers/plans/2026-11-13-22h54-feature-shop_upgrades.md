# Boutique et améliorations — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Ajouter la boutique et les améliorations individuelles Protection/Puissance, avec gestion du groupe, sauvegarde compatible et combat cohérent.

**Branch:** `maxime_a/2026_11_13/22h54_feature_shop_upgrades`
**Base commit:** `6317371e9d761d179fa4039e7827d558dbb757fa`
**Spec / original request:** `../documents/my_request/request_model.md`, « Boutique et améliorations des unités du joueur » (sections 0–7). Lancement demandé : lire le workflow de planification, planifier et réaliser toutes ces demandes, uniquement dans ce workspace.
**Architecture:** Conserver les services et la progression existants. Deux compteurs d'exemplaires libres et un identifiant facultatif par unité suffisent ; les PV maximum et dégâts se calculent depuis l'équipement, sans modifier les statistiques partagées. Les transactions restent dans PlayerProgress ; les dialogues utilisent les composants visuels existants.
**Tech Stack:** Vite, TypeScript, CSS, assertions existantes exécutées par Node, Google Chrome headless muet.

## Global Constraints

- Un seul emplacement, vide au départ et pour les recrues ; aucun bonus aux ennemis ou civils.
- Protection : +1 PV actuel et maximum ; retrait -1 chacun ; refus à 1 PV, message exact « Retrait impossible : l'unité doit avoir au moins 2 PV. »
- Puissance : Cutter/Rifle/Grenade uniquement ; +1 dégât direct par cible, centre et zone de grenade inclus ; collisions inchangées.
- Achat/vente : 25/25 pièces ; stock illimité ; vente des exemplaires libres uniquement.
- Équiper/retirer/remplacer/transférer gratuitement hors mission ; toute action refusée conserve exactement l'état.
- Anciennes sauvegardes version 3 sans nouveaux champs conservées, y compris leur mission en cours. Versions anciennes déjà rejetées par le jeu inchangées.
- Préserver interface, accessibilité, règles de recrutement/soins, sauvegardes et vue tactique isométrique.
- Aucun ajout de dépendance, publication, opération Git distante ou suppression de branche.

## Decisions and exclusions

- Exécuter dans le checkout propre sur une branche dédiée : aucun travail local à isoler. Une seule branche couvre cette fonctionnalité liée.
- `UpgradeID = 'protection' | 'power'`, `upgrade?: UpgradeID` sur RosterUnit/GameUnit, `upgradeInventory: Record<UpgradeID, number>` dans PlayerSave ; champs absents normalisés sans appliquer de bonus.
- Les missions utilisent déjà un instantané initial immuable : l'équipement suit ce même cycle de reprise. La restitution des morts intervient lors de la résolution définitive, une seule fois.
- Les patients restent gérables depuis « Groupe » ; modifier Protection conserve les PV manquants, donc le tarif/remboursement des soins.
- Réutiliser le verrouillage actuel des services pendant une mission active, déploiement inclus.
- « Groupe » affiche toutes les unités, y compris les patients ; le sélecteur d'engagement conserve sa sélection de 1 à 4 unités disponibles.
- Boutique : marqueur cartographique plat cohérent avec caserne/clinique ; aucun bâtiment tactique ni nouvel effet de jeu. Suivre le précédent artwork des marqueurs et conserver les étapes/sources.
- Hors périmètre : nouvelles améliorations, échanges automatiques entre porteurs, refonte du combat, mode de projection supplémentaire.

## Review Focus

- Sauvegarde malformée : rejeter types inconnus, compteurs négatifs/fractionnaires et équipement incompatible sans accepter un maximum arbitraire.
- Opérations depuis une instance périmée : rafraîchir avant mutation, interdire dépenses/équipements pendant une mission lancée ailleurs.
- Patients et Protection : équipement/retrait/transfert ne modifient pas le nombre de PV manquants ni le remboursement payé.
- Grenade : alliés, porteur et bâtiments suivent les cibles existantes, bonus appliqué une fois à chacun ; prévision sans mutation.
- Dialogue reconstruit après action : focus clavier utilisable, messages accessibles, aucune commande perdue sur petit écran.

## Baseline

- `pnpm test` : 51 fichiers/checks Node réussis, 0 échec, 1 contrôle de signal audio optionnel ignoré (comportement existant).
- `pnpm lint` : réussi.
- `pnpm build` : réussi.
- Journaux : `.superpowers/shop-baseline/`. Vérifier également les scénarios Chrome existants avant modification de leur interface.

### Task 1: Modèle d'amélioration, combat et prévisions

**Files:** créer `src/upgrades.ts` ; modifier `src/game.ts`, `src/interaction.ts` ; créer `src/upgrades.test.ts` et ajouter au script test dans `package.json`.
**Interfaces:** `UpgradeID`, `UPGRADES`, `isUpgradeID(value: unknown): value is UpgradeID`, `canEquipUpgrade(unitID: number, upgrade: UpgradeID): boolean`. `GameUnit.upgrade?: UpgradeID`. `unitMaxHealth(unit: Pick<GameUnit, 'unitID' | 'maxHealth' | 'upgrade'>): number`. `unitAttackDamage(unit: GameUnit, splash?: boolean): number`.

- [x] Écrire les assertions : bonus individuel ; prévision et attaque réelles identiques ; Cutter 5 dégâts directs, Rifle 4, Grenade 3 centre/2 autour ; collisions inchangées ; protection et Medic plafonnés ; boss/escorte inchangés ; absence de modification des stats partagées.
- [x] Exécuter le test ciblé, constater l'échec attendu avant production.
- [x] Ajouter les définitions minimales ; dériver PV maximum ; partager dégâts centre/zone dans resolveStrike et descriptions ; afficher l'amélioration dans unitEffectsText.
- [x] Exécuter `pnpm test`, `pnpm lint`, `pnpm build`. Attendu : aucun nouvel échec.
- [x] Commit `feat: add unit upgrade combat effects`.

### Task 2: Inventaire, équipement, clinique et sauvegarde

**Files:** `src/player-progress.ts`, `src/player-progress.test.ts`, `src/service-test-progress.ts`, `src/service-test-progress.test.ts` ; tests ciblés dans `src/player-upgrades.test.ts` (nouveau module inclus dans la commande test).
**Consumes:** types et helpers de Task 1.
**Produces:** `PlayerProgress.upgradeInventory` (copie), `upgradeOffer(upgrade: UpgradeID, action: 'buy' | 'sell'): { cost: number, error: string | null }`, `buyUpgrade(upgrade: UpgradeID): string | null`, `sellUpgrade(upgrade: UpgradeID): string | null`, `equipUpgrade(id: string, upgrade: UpgradeID): string | null`, `removeUpgrade(id: string): string | null`, `transferUpgrade(fromId: string, toId: string): string | null`.

- [x] Écrire les tests : achat à 24/25 pièces, exemplaires multiples, vente possédée/libre, compatibilité, chaque exemple du tableau Protection, remplacement/transfert occupé et refus sur source/cible à 1 PV, aucune double application, conservation du total et absence de mutations refusées.
- [x] Ajouter migration v3 sans champs, données invalides, mission ancienne active, équipement déployé/repris, survie et mort/restauration exactement une fois, nouvelle partie et recrue sans équipement, instance périmée, mission verrouillée.
- [x] Ajouter soins/admission/retrait/guérison avec maximum protégé ; changement d'équipement en clinique conserve facture et remboursement.
- [x] Constater les échecs attendus, puis implémenter mutations atomiques et validations dans PlayerProgress ; conserver les garde-fous d'identité et sauvegarde existants.
- [x] Exécuter `pnpm test`, `pnpm lint`, `pnpm build`. Attendu : tous les comportements existants et nouveaux passent.
- [x] Commit `feat: persist inventory and unit equipment`.

### Task 3: Boutique, groupe et intégration visuelle

**Files:** créer `src/shop-panel.ts`, `src/group-panel.ts`, `src/upgrades-panel.css` ; modifier `src/world-map-screen.ts`, `src/world-map.css`, `src/main.ts`, `src/clinic-panel.ts`, `docs/artwork-prompts.md` ; ajouter sources artwork et marqueur dans les emplacements existants ; modifier `tests/services.html`, `tests/services-fixture.html`, créer `tests/upgrades.html`.
**Consumes:** transactions Task 2 ; helpers et libellés Task 1.
**Produces:** `createShopPanel(host, getProgress, changed)`, `createGroupPanel(host, getProgress, changed)` avec `open(source)`, `close(restoreFocus?)`, `isOpen`, selon les panels existants.

- [x] Vérifier baseline Chrome services/services-integration/clinic/economy/campaign/world-map avec pilote existant, muet ; conserver journaux et captures sous `../documents/verification/`.
- [x] Ajouter assertions navigateur pour boutique verrouillée/débloquée, navigation, ouverture/fermeture/focus, achat/vente, gestion des unités en clinique, équipement/retrait/remplacement/transfert, incompatibilité, refus à 1 PV et rechargement. Constater l'échec sur les nouvelles commandes absentes.
- [x] Créer marqueur et sources selon workflow artwork et précédent caserne ; conserver présentation cartographique plate.
- [x] Réutiliser shell native dialog et styles des services ; commandes natives clavier, libellés/reasons accessibles, statuts live et focus après action.
- [x] Intégrer boutique dans révélation/annulation/motion réduite/légende/layout/fermeture des services ; bouton Groupe accessible depuis carte du monde.
- [x] Corriger les affichages de clinique et sélection d'équipe avec unitMaxHealth ; conserver tous les contrôles existants.
- [x] Chrome aux tailles 1280×720, 640×360, 320×480 ; flux réels achat → groupe → mission → retour/rechargement ; aucun son du jeu.
- [x] Exécuter tests, lint, build et scénarios concernés. Commit `feat: add shop and group equipment panels`.

### Task 4: Revue, preuve complète et intégration locale

**Files:** plan, éventuels correctifs ciblés et preuves de validation.
**Consumes:** Tasks 1–3.

- [x] Relire chaque exigence de la spécification et associer preuve automatisée ou contrôle Chrome ; relever toute lacune.
- [x] Revue indépendante du diff complet et chemins connectés ; corriger les défauts importants avec test de régression.
- [x] Exécuter `pnpm test`, `pnpm lint`, `pnpm build` ; Chrome : upgrades, services, services-integration, clinic, economy, campaign, world-map, world-map-navigation, world-map-viewport, world-map-cards, world-map-progression, menu-flow, menu-layout, combat-preview, medic.
- [x] Intégrer le dernier `main` local dans la branche du plan ; relancer les contrôles affectés si changements.
- [ ] Squash merge local sur `main`, commit `feat: add shop and unit upgrades`, puis vérifier le résultat. Aucun push ni suppression de branche.
- [ ] Rapport français : comportement, preuves, limites, chemin du plan, branche conservée et SHA du squash.

