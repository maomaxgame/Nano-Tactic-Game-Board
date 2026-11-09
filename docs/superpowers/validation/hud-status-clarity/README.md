# Validation — HUD et poison

## Périmètre

Branche : `maxime_a/2026_11_09/13h29_feature_hud_status_clarity`.
Base : `1982c79aab8c4e1269873d5e072d28ab0df34ca3`.
Plan : `docs/superpowers/plans/2026-11-09-13h29-feature-hud_status_clarity.md`.
Spécification : `../documents/my_request/request_model.md`.

Après présentation du cartouche Medic dans Chrome, l’utilisateur a confirmé « c’est ok pas besoin ». Sa position affichée est conservée ; la demande initiale de descente de 25 % est remplacée dans la spécification et le plan. Aucun décalage supplémentaire n’est appliqué.

## Correspondance des exigences et vérifications

| Exigence | Résultat attendu et preuve |
| --- | --- |
| Français et PV | Prévisions, annonces, descriptions de cases, historique et résultats traduits. Langue racine `fr`. Test unitaire des transitions exactes de PV, test du rapport des renforts et contrôle HUD de la langue et du libellé de carte. Recherche des sources de production : aucune occurrence HP. |
| Liste compacte | Portraits existants, barres de PV uniformes, deux indicateurs distincts déplacement/action, fin des deux phases, effets et fléchettes accessibles. `hud-clarity`, `tactical-readability`, `tactical-flow`, `medic`. |
| Historique des renforts | Déplacé dans les réglages, avec annulations, dégâts, PV restants et arrivées conservés. Test visible même pendant un survol de bâtiment et libellé de largeur normale. `missions`, `mission.test.ts`, `hud-clarity`. |
| Cartouche sélectionné | Largeur 280 px sur ordinateur, largeur adaptée sur mobile. Capacités et effets conservés, PV et disponibilités non répétés, descriptions courtes. Position acceptée, panneau entièrement visible. `hud-clarity` sur quatre formats. |
| Actions et commandes | Aucun bouton Viser/Annuler la visée. Déplacement puis action, rester sur place, annulation, Échap, clic droit, A et Maj-clic conservés. Appui long tactile pour le tir allié volontaire ; toucher normal sélectionne. Tests de relâchement, glissement, annulation du pointeur et absence de double action. `hud-clarity`, `tactical-flow`, `tactical-readability`, `medic`, `forest-fire`. |
| Objectifs | Principal et secondaire séparés visuellement, conditions/progression et états actif/échoué/réussi conservés. `hud-clarity`, `missions`, `secondary.test.ts`. |
| Poison | Icône reconnaissable et badge au-dessus des PV ; dégâts et tours réels, particules discrètes, palette commune aux prévisions/application/statut/informations. Deux équipes, plusieurs unités, déplacement, cumul, expiration et disparition. `poison-display`, `medic`, tests unitaires Medic. |
| Animations réduites | Préférence native Chrome `prefers-reduced-motion: reduce`, effet statique et état lisible. Suite complète normale et réduite à consigner ci-dessous. |
| Disposition | Géométrie vérifiée à 1260×820, 390×844, 960×480 et 320×640. Capture mobile à 390×740. Les informations de bâtiment évitent les panneaux du HUD quand une position libre existe. |
| Carte et accessibilité | Projection 2D isométrique conservée, HUD plat, contrôles clavier, noms accessibles et valeurs de PV conservés. `isometric`, `unit-facing`, `unit-sizing`, `unit-selection`, `movement-planning`, `bridge-exits`. |
| Autres fonctionnalités | Renforts, tirs, collisions, feu, soins, objectifs, déploiement, musique, bruitages, volume et résultats conservés. Suite existante, plus contrôles audio et retour de combat. Aucune règle de combat ni dépendance ajoutée. |

## Référence avant modification

- `pnpm test` : 42 tests de premier niveau réussis, aucun échec, un contrôle audio de signal optionnel désactivé par défaut.
- `pnpm lint` et `pnpm build` : succès.
- Google Chrome : 19/19 scénarios existants en mode normal.

## Revue indépendante et corrections

Revue de branche par GPT-6.1 Terra, raisonnement xhigh, en lecture seule. Points matériels traités : position du cartouche clarifiée avec l’utilisateur ; historique toujours visible et styles du bouton de réglages limités à son propre résumé ; langue française à la racine. Aucun point mineur différé.

Contrôles RED puis GREEN : prévision française/PV, historique visible au survol, langue du document, historique de renfort en PV et placement mobile des informations de bâtiment. Les écritures de géométrie sont différées hors des callbacks ResizeObserver pour éviter les notifications croisées lors des changements de taille. Les assertions dépendantes des textes sont traduites en conservant les mêmes valeurs et comportements.

## Résultats finaux

- Branche finale : `pnpm test` réussi (42 tests de premier niveau réussis, 0 échec, 1 contrôle de signal audio optionnel désactivé), `pnpm lint` et `pnpm build` réussis.
- Google Chrome, préférence native de réduction des animations : 22/22 scénarios réussis. Le contrôle HUD a ensuite été relancé avec les dernières corrections de libellé et d’espacement mobile : 3/3 groupes réussis.
- Google Chrome, animations normales : 22/22 scénarios réussis sur la branche finale. Les échecs clavier observés après fermeture de DevTools provenaient de la fenêtre Chrome inactive ; après activation réelle de la fenêtre, tous ces contrôles passent sans changement du produit.
- Options audio : 5/5 groupes réussis avec les vrais médias, incluant volume, canaux indépendants, redémarrage et menu à 360×240.

- Retours audiovisuels de combat : 10/10 groupes réussis, incluant synchronisation native des effets, annulation au redémarrage, résultats, clavier et absence d’audio.

## Intégration locale

- Dernier `main` local intégré dans la branche avant fusion : aucun changement concurrent ni conflit.
- Squash d’implémentation sur `main` : `f95efc92bd1cc9d0151e66fa662f48c03c971341` (`feat: simplify tactical HUD and poison feedback`). Arbre identique à la branche validée.
- Sur ce `main` : `pnpm test` réussi (42 réussis, 0 échec, 1 contrôle optionnel désactivé), `pnpm lint` et `pnpm build` réussis. Chrome : HUD 3/3 et poison 3/3, puis inspection visuelle de la scène Medic avec poison allié et ennemi.
- Branche du plan conservée. Compte rendu et cases du plan finalisés ensuite sur cette branche ; seul ce complément documentaire est ajouté à `main`. Aucun code du produit ne change après les contrôles.
- Journaux complets dans `documents/validation/hud-status-clarity/` à la racine du workspace. Spécification mise à jour dans `documents/my_request/request_model.md`, hors du dépôt Git de l’application.

## Captures

- [HUD et poison — normal](hud-poison-normal.jpg)
- [HUD et poison — animations réduites](hud-poison-reduced.jpg)
- [HUD mobile](hud-mobile.jpg)

Captures de Google Chrome sur scènes de test déterministes, avec les sprites et le moteur réels. Aucun visuel du jeu n’a été remplacé.

## Limites

Le contrôle de signal audio optionnel (`test:sfx:signal`) n’est pas lancé ; il était déjà désactivé dans la référence. Aucun déploiement ni opération Git distante n’est effectué.
