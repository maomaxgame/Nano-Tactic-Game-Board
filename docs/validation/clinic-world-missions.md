# Validation : remboursements de clinique et progression des missions

## Références

- Demande : `../documents/my_request/request_model.md`, depuis la racine du dépôt frontal.
- Plan : [2026-11-11-23h00-feature-clinic_and_mission_choices.md](../superpowers/plans/2026-11-11-23h00-feature-clinic_and_mission_choices.md).
- Branche conservée : `maxime_a/2026_11_11/23h00_feature_clinic_and_mission_choices`.
- Base locale : `2a171bfedb1c53b04eeaa27994ec15a705d3343b`.

## Comportements livrés

La clinique propose « Retirer des soins » avec le montant du remboursement annoncé avant l’action. Le retrait rembourse intégralement, conserve identité et PV, libère la place et rend l’unité disponible. Les listes, les soldes et le focus sont actualisés dans le panneau partagé entre campagne et mode Test.

Les offres de campagne suivent les seuils : 0–4 missions terminées donnent 3 choix, 5–9 donnent 4 choix, 10–15 donnent 5 choix et 16 ou plus donnent 6 choix. Victoires et défaites comptent une fois. Légende et instructions accessibles indiquent le nombre réel d’offres.

## Preuves par exigence

| Exigence | Vérification |
| --- | --- |
| Remboursement exact, y compris avec solde nul, identité et blessures conservées | `src/player-progress.test.ts` : admission de 30 pièces, annulation, solde restauré et effectif comparé à l’état initial ; `tests/clinic.html` contrôle interface et sauvegarde. |
| Place libérée et unité de nouveau déployable | Tests de modèle et sélection d’équipe réelle après retrait dans `tests/clinic.html`. |
| Pas de guérison après annulation ; réadmission payante | Test de modèle : combat terminé après annulation, PV inchangés, nouvelle admission facturée puis remboursée indépendamment. |
| Refus des retraits invalides, répétés, périmés et pendant une mission | Tests de modèle sans modification de sauvegarde ; parcours Chrome avec ancien bouton et guérison externe. |
| Ancien bouton après retrait puis réadmission dans un autre onglet | Régression modèle observée en échec puis corrigée ; `tests/clinic.html` vérifie la conservation de la nouvelle admission et l’absence de remboursement. |
| Sauvegarde, rechargement, mémoire et quota indisponible | Tests du modèle avec stockage nul, refusé et écriture en échec ; Chrome vérifie retrait en mémoire et maintien de l’avertissement. |
| Compatibilité des patients existants | Version 3 inchangée ; les patients sans identifiant d’admission restent acceptés et remboursables. Tests des anciennes données et rejet des métadonnées invalides. |
| Accessibilité et petits écrans | Message dans région live, libellé du bouton comprenant unité et montant, focus sur contrôle survivant ; Chrome à 1280×720, 640×360 et 320×480. Tab natif atteint le bouton de retrait sur mobile. |
| Comptage 3/4/5/6 et bornes exactes | `src/world-map.test.ts` : compteurs 0, 2, 3, 4, 5, 7, 8, 9, 10, 14, 15, 16 et 50 ; 70 graines, régions/objectifs distincts, hasard constant. |
| Nouveaux choix dès franchissement, persistance et remise à zéro | `tests/world-map-progression.html` : transitions 4→5, 9→10 et 15→16 avec victoire et défaite, rechargement et nouvelle campagne. |
| Mission non terminée ou recommencée, règlement unique, Test isolé | Nouveau scénario de progression, tests du modèle et scénarios existants campagne/services. |
| Consultation sans renouvellement intempestif | Comparaison de référence et contenu des six offres après fiches, services, retour de sélection d’équipe et redimensionnement. |
| Six missions utilisables, services conservés | Sélection au clavier des six régions, accès clinique/caserne et lancement réel de chacune des six missions depuis une fenêtre étroite. |
| Difficultés, récompenses, déploiement et autres contrôles préservés | Assertions existantes conservées dans les tests de génération et scénarios campagne, services, fiches, navigation et carte entière. Aucun changement de projection, d’art ou de règles tactiques. |

## Cycle de tests

Avant modification : `pnpm test` donne 50 réussites, aucun échec et un test audio optionnel ignoré ; `pnpm lint` et `pnpm build` réussissent.

Échecs observés avant implémentation : méthode de retrait absente ; bouton de retrait absent dans Chrome ; « exactly 4 offers after 5 completed missions » ; instructions accessibles conservant le nombre fixe ; annulation incorrecte d’une réadmission ; remboursement tronqué au plafond numérique. Chaque cause est ensuite couverte par les vérifications correspondantes réussies.

Commandes depuis `nano-tactic-game-board-front/` :

```sh
pnpm test
pnpm lint
pnpm build
pnpm test:browser
```

Les scénarios sont ouverts et leur résultat terminal est lu dans Google Chrome ; le lancement du serveur seul n’est pas compté comme une réussite.

| Scénario Chrome | Résultat sur la branche fonctionnelle |
| --- | --- |
| `tests/clinic.html` | PASS — 8 groupes clinique, y compris réadmission externe et retrait sans stockage |
| `tests/services.html` | PASS — caserne, déblocage ordonné et accessibilité |
| `tests/services-integration.html` | PASS — services Test, recrutement et progression de campagne |
| `tests/campaign.html` | PASS — 8 groupes de contrôles campagne |
| `tests/world-map.html` | PASS — 5 groupes map-monde |
| `tests/world-map-cards.html` | PASS — 42 fiches QG, objectifs et difficultés |
| `tests/world-map-navigation.html` | PASS — 3 choix concurrents au chargement |
| `tests/world-map-viewport.html` | PASS — 3 groupes carte entière |
| `tests/world-map-progression.html` | PASS — 5 groupes progression |

## Revue et décisions

Une revue indépendante a identifié le retrait périmé après réadmission. Correction : chaque nouvelle admission reçoit `clinicAdmissionId`, le bouton transmet l’identité affichée et le modèle la compare après actualisation. Guérison et annulation suppriment cette métadonnée. Les anciens patients sans ce champ restent compatibles sans migration ni changement de version.

La revue a également signalé le plafond numérique sur les sauvegardes valides proches de `Number.MAX_SAFE_INTEGER`. Le retrait est refusé avec explication tant que le solde ne peut pas recevoir tout le remboursement. Dépenser des pièces permet ensuite le remboursement intégral. Aucun montant n’est tronqué et aucun patient n’est retiré lors du refus.

Autres choix d’exécution : branche dédiée dans le checkout initial propre ; réutilisation des véritables scénarios `services.html` / `services-integration.html` ; correction du nombre dans les instructions accessibles en plus de la légende. Aucun changement concurrent n’a été écarté.

Captures natives Chrome : [retrait mobile](../screenshots/clinic-withdrawal-mobile.png) et [six missions sur mobile](../screenshots/world-missions-six-mobile.png). Les dimensions mobiles correspondent à l’iframe réelle du jeu, pas à la fenêtre Chrome complète.

## Vérification finale

Après intégration du dernier `main` local : `pnpm test` réussit avec 50 tests réussis, aucun échec et le même test audio optionnel ignoré ; `pnpm lint` et `pnpm build` réussissent. Les neuf scénarios Chrome ci-dessus constituent les contrôles de livraison, répétés sur le résultat du squash merge. Le SHA de livraison est fourni dans le compte rendu final et dans l’historique local `main`.

Le test audio ignoré est le contrôle de signal préexistant, activable séparément par `pnpm test:sfx:signal`. Aucune dépendance ajoutée, aucun déploiement ni push effectué.
