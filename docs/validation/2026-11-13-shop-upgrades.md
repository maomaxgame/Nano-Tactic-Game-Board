# Boutique et améliorations — validation

Spécification : `../../../documents/my_request/request_model.md`.
Plan : [boutique et améliorations](../superpowers/plans/2026-11-13-22h54-feature-shop_upgrades.md).
Base locale : `6317371e9d761d179fa4039e7827d558dbb757fa`.
Branche conservée : `maxime_a/2026_11_13/22h54_feature_shop_upgrades`.

## Réalisation

Boutique cartographique, inventaire libre, équipements individuels Protection et Puissance, gestion de tout le groupe (patients inclus), calculs de combat et affichages cohérents, migration compatible des sauvegardes version 3. Aucun changement des statistiques de base partagées ou des règles de collision.

Les exemplaires identiques sont comptés, sans identité artificielle : chaque unité porte au plus un identifiant d'amélioration. Les opérations revalident la sauvegarde avant mutation et n'appliquent les modifications qu'après validation de toutes les unités concernées. Les PV actuels ne changent qu'au moment d'un changement d'équipement ; le maximum est dérivé. Le résultat d'une mission restitue une seule fois les équipements des morts.

## Matrice d'acceptation

| Exigence du prompt | Preuve |
| --- | --- |
| Emplacement individuel, vide au départ, sur recrue et ancienne sauvegarde | `player-upgrades.test.ts` : nouvelle partie, recrue, migration ; Chrome `upgrades` : groupe avant déblocage |
| Groupe entier accessible, patients compris ; aucun bonus aux ennemis/civils | Types/validation d'équipement ; tests compatibilité et sauvegarde d'ennemi ; Chrome patients |
| Achat/vente 25/25, stock illimité, refus sans fonds ou exemplaire libre | Tests 24/25 pièces, achats multiples, vente équipée/interdite ; Chrome portefeuille |
| Une copie ne peut être libre et équipée simultanément ; conservation du total | Tests inventaire, équipement, remplacement, transfert vide/occupé et retour de mort |
| Opérations gratuites, hors mission, instance périmée refusée | Comparaison de sauvegarde avant/après refus ; tests verrouillage et instance périmée ; Chrome |
| Protection : +1 PV actuel/max, -1 au retrait, aucun cycle de soin gratuit | Tous les exemples chiffrés et cycles dans `player-upgrades.test.ts` |
| Protection à 1 PV : refus exact, y compris source/cible d'un transfert | Tests de refus atomique, message exact et absence d'écriture ; Chrome contrôles désactivés/statut |
| Rééquiper/transférer vers soi : aucun effet supplémentaire | Tests de non-opération, y compris à 1 PV |
| Puissance Cutter/Rifle/Grenade, centre et zone +1 une fois par cible | `upgrades.test.ts` : valeurs 5/4/3/2, centre unité+bâtiment et dégâts collatéraux alliés |
| Collisions et règles de ciblage inchangées ; prévision sans mutation | Tests collision et égalité prévision/résultat ; suite combat existante et Chrome `combat-preview` |
| Maximum protégé utilisé par Medic, clinique, déploiement, sélection et carte | Tests auto-soin, admission/refus/remboursement/guérison ; Chrome `upgrades`, `clinic`, `medic` |
| Chargement ancien avec mission active ; identité et progression conservées | Tests migration de l'inventaire absent et reprise de mission ancienne |
| Sauvegarde d'équipement, réserve, survivant, mort et reprise sans bonus doublé | Tests déploiement/reprise/résolution unique ; flux Chrome réel groupe → mission → rechargement → retour |
| Interface compacte, libellés/raisons accessibles et commandes clavier | Dialogues natifs ; clavier Chrome Entrée/Tab/Échap ; noms accessibles vérifiés dans l'arbre Chrome |
| Carte, panneaux et légende aux trois formats et motion réduite | Chrome `services`, `upgrades` : 1280×720, 640×360, 320×480, carte dense, interruption de chaque phase |
| Régressions recrutement, clinique, combat, sauvegarde et navigation | Suite complète Node, lint/build, quinze scénarios Chrome existants et nouveau scénario |
| Workflow artwork | Artwork SVG → modèle SVG → base runtime identique ; même exception cartographique plate que caserne, zéro nouvelle pose dessinée ; sources et brief dans `artwork-prompts.md` |

## Vérifications

- Baseline avant code : `pnpm test`, `pnpm lint`, `pnpm build` réussis ; six scénarios Chrome existants réussis.
- Tests ciblés rouge → vert : Puissance absente, API de transactions absente, boutique absente ; puis validations des statistiques et refus des inventaires inconnus.
- Après chaque tâche : suite Node complète, lint et build réussis.
- Chrome, toujours `--headless=new --mute-audio`, profils isolés, serveur `pnpm test:browser` sur `127.0.0.1:5174`.
- Scénarios : `upgrades services services-integration clinic economy campaign world-map world-map-navigation world-map-viewport world-map-cards world-map-progression menu-flow menu-layout combat-preview medic`.
- Contrôle clavier natif supplémentaire : achat et équipement avec Entrée, navigation Tab, Échap/focus restauré ; neuf captures monde/boutique/groupe aux trois formats.
- Revue indépendante du diff complet et des chemins connectés : un défaut de validation confirmé, corrigé par `d881953` avec test rouge → vert et absence d'écriture. Aucun autre défaut confirmé.

Les sources d'exécution et captures sont conservées dans [le dossier de preuve](../../../documents/verification/2026-11-13-22h54-shop_upgrades/). Exemples inspectés : [carte](../../../documents/verification/2026-11-13-22h54-shop_upgrades/keyboard-verified-world-1280x720.png), [boutique mobile](../../../documents/verification/2026-11-13-22h54-shop_upgrades/keyboard-verified-shop-320x480.png), [groupe mobile](../../../documents/verification/2026-11-13-22h54-shop_upgrades/keyboard-verified-group-320x480.png), [groupe bureau](../../../documents/verification/2026-11-13-22h54-shop_upgrades/keyboard-verified-group-1280x720.png).

## Limites et déroulement des contrôles

Le contrôle optionnel d'analyse du signal audio reste ignoré, comme au baseline. Aucun changement audio du jeu ; l'écoute n'était pas requise.

Le serveur de fixtures a dû être redémarré après modification de `main.ts` : son module virtuel conservait la version précédente malgré le rechargement. La version effectivement servie a été comparée au fichier avant redémarrage. Le pilote clavier a également été corrigé pour émettre le caractère Entrée et son événement `keypress`, absents de sa première tentative ; aucune modification du jeu pour contourner ce défaut de test.

## Intégration locale terminée

Squash fonctionnel sur `main` : `347ca18e4851f69cd233a5ec74a623056376b909`. La branche du plan est conservée. Node `v26.0.0`, pnpm `10.20.0`.

Vérifications sur le résultat intégré : `pnpm test` **53 réussites, 0 échec, 1 contrôle audio optionnel ignoré** ; `pnpm lint` et `pnpm build` réussis. Les **15 scénarios Chrome** ont tous réussi, sans erreur JavaScript rapportée ; achat et équipement au clavier, focus/Échap, noms accessibles et neuf captures aux trois formats également validés. Le contrôle visuel de collision a confirmé la prévision puis le résultat réel à 2 PV.

La première exécution Chrome après fusion a perdu une session CDP (`Session with given id not found.`) après sept scénarios réussis. La reprise complète isolée a réussi les quinze scénarios et les contrôles supplémentaires, sans changement du jeu.

Preuves finales : [résultats Chrome](../../../documents/verification/2026-11-13-22h54-shop_upgrades/main-isolated-results.json), [clavier et formats](../../../documents/verification/2026-11-13-22h54-shop_upgrades/main-isolated-ui-review.json), [carte mobile](../../../documents/verification/2026-11-13-22h54-shop_upgrades/main-isolated-world-320x480.png), [boutique](../../../documents/verification/2026-11-13-22h54-shop_upgrades/main-isolated-shop-1280x720.png), [groupe](../../../documents/verification/2026-11-13-22h54-shop_upgrades/main-isolated-group-1280x720.png). Les journaux des commandes Node/lint/build sont conservés dans `.superpowers/shop-baseline/main-*.log`.

Cet enregistrement final modifie uniquement le plan et le bilan de validation, après vérification du code intégré.
