# Validation des renforts de l’assaut

Demande : `../documents/my_request/request_model.md` depuis la racine du dépôt front-end.
Plan : `docs/superpowers/plans/2026-11-09-23h05-feature-assault_reinforcements.md`.
Base : `1d6b891a37badc41729559f933d30fb374838d21`.

## Référence et preuve de régression

- Avant modification : `pnpm test`, `pnpm lint` et `pnpm build` passent. Le test runner rapporte 44 réussites, 0 échec et 1 test audio optionnel ignoré ; les modules contiennent 287 contrôles de comportement.
- Google Chrome avant modification : `tests/objectives.html` valide ses 13 contrôles ; `tests/missions.html` valide ses 10 contrôles.
- Test de cadence ajouté avant le moteur : échec attendu « unlimited assault schedules its first wave at turn 5 ». Les sept premiers scénarios d’assaut échouent ensuite pour absence de vagues.
- Après activation du mécanisme existant : 38 contrôles d’objectifs passent, dont huit nouveaux scénarios du moteur.
- Test du HUD ajouté avant le présentateur : échec attendu « unlimited assault exposes reinforcement countdowns ». Chrome échoue aussi sur « compteurs adaptés au mode choisi » après adaptation de l’attente de présentation de l’assaut.
- Après correction du présentateur : 39 contrôles d’objectifs passent. Aucun comportement existant n’a été supprimé ou assoupli.

## Couverture des exigences

| Exigence | Preuve |
| --- | --- |
| Annonce T4/9/14/19, arrivée T5/10/15/20, prochaine T25 | `src/objectives.test.ts` : scénario de cadence ; dates et effectifs attendus littéraux |
| Pas d’arrivée prématurée ni de double traitement | Même scénario : absence avant échéance, annonces figées, appels répétés sans mutation |
| Déploiement et ouverture restent au tour joueur 1 | Scénario de déploiement réel avec `deployUnit`, `startBattle`, `runEnemyTurn` ; navigateur avec confirmation réelle |
| Tirage de 1, 2 ou 3 ennemis ; tous les rôles 0–4 ; doublons | Table déterministe indépendante pour effectif et type ; Medic avec PV et trois fléchettes |
| Types tirés individuellement, positions conservées | Scénario de vague mixte `[0,4,1]` et contrôle des arrivées aux positions annoncées |
| Capacité réduite ou nulle, reprise à l’échéance suivante | Scénarios de capacité 0/1, puis réouverture d’une case et arrivée T10 |
| Blocage, départ, ennemi ou terrain devenu incompatible | Scénario paramétré : dégâts de 2 PV, mort possible, annulations sans déplacement ou remplacement, historique par membre et prochaine vague T10 |
| Mission active sans ennemis, au-delà de T15 | Scénario de cadence : suppression des ennemis entre vagues, `turnLimit === null` jusqu’à T20 |
| Bâtiment cible de 10 PV et victoire spécifique conservés | Assertions existantes sur les objectifs et attaque réelle du bâtiment ; tests des autres objectifs inchangés |
| Victoire/défaite avant une vague annoncée | Deux scénarios terminaux : motif de résultat, suppression de la date et des apparitions, appels ultérieurs inertes |
| Fin de mission pendant une vague | Dernier soldat tué par le premier blocage : état nettoyé avant le yield, reprise du générateur sans autre arrivée |
| Cadence, compteur, annonce, marqueur accessible, historique | Test du présentateur et parcours navigateur réel T1 à T9, déplacement sur marqueur et blocage T5 |
| Aucun compte à rebours de fin de mission | Présentateur sans échéance ni urgence de fin ; même contrôle dans Chrome |
| Nettoyage visible après résultat | Chrome : élimination par poison pendant une annonce, aucun ennemi arrivé, compteurs/annonce/marqueurs masqués |
| Autres missions, contrôles, accessibilité et projection conservés | Suite complète ; scénarios Chrome d’objectifs et de missions ; contrôles de clavier, focus, descriptions accessibles, carte isométrique et HUD plat à 360 px |

## Vérifications de la branche

- `pnpm test` : 44 réussites du runner, 296 contrôles de comportement, 0 échec, 1 test audio optionnel ignoré comme à la référence.
- `pnpm lint` : réussite, aucun avertissement.
- `pnpm build` : réussite du contrôle TypeScript et de la compilation Vite.
- `pnpm test:browser` : serveur de fixtures ouvert sur `127.0.0.1:5174` ; les résultats sont lus dans Google Chrome.
- Chrome `tests/objectives.html?check=assault-green` : **PASS — 16 contrôles**, mouvement normal. Inclut les trois nouveaux contrôles d’assaut et les anciens contrôles d’escorte et de mobile.
- Inspection manuelle dans Chrome : sélection de l’assaut, déploiement des cinq soldats, ouverture, puis trois fins de tour jusqu’à T4. Capture observée dans la session : cadence et avertissement lisibles, bâtiment à 10/10 PV, marqueur sur la carte isométrique, HUD plat.
- Chrome `tests/missions.html?check=assault-feature` : **All 10 mission browser checks passed**, dont survie aux tours 10 et 25, blocages partiels/létaux et nettoyage après victoire.

Logs complets dans le workspace, hors dépôt front-end : `../documents/validation/destroy-building-reinforcements/` (`baseline-*`, `task-1-*`, `task-2-*`, `feature-*`).

## Intégration et limites

Revue indépendante du diff et de ses appels reliés : aucun défaut Critical, Important ou Minor ; aucun comportement écarté de la revue. Verdict : prêt à intégrer.

`git merge main` sur la branche du plan : « Already up to date. » ; main reste au commit de base. Après cette intégration, `pnpm test`, `pnpm lint` et `pnpm build` passent à nouveau (`integrated-*.log`). Squash du plan et de l’implémentation dans main : `5ed9a91` (`feat: add assault reinforcements`). Vérification après squash : `pnpm test`, `pnpm lint` et `pnpm build` passent (`main-*.log`), avec 296 contrôles de comportement, 44 réussites du runner, 0 échec et le même test audio optionnel ignoré. Google Chrome sur ce résultat : `tests/objectives.html?check=assault-main` affiche **PASS — 16 contrôles** ; `tests/missions.html?check=assault-main` affiche **All 10 mission browser checks passed**. Le contenu du squash est identique à celui de la branche revue (`git diff --exit-code <branche> main`).

La branche du plan est conservée. Aucune opération Git distante ni déploiement. Le dernier changement de livraison enregistre uniquement ce bilan et les étapes terminées du plan ; aucun fichier du jeu, fixture ou outil n’est modifié après la validation Chrome.

Le contrôle audio décodé `decoded effects have action bodies, quiet edges, and a restrained UI mix` reste désactivé par défaut sans `SFX_SIGNAL_TEST=1`, comme à la référence. Aucun asset ni traitement audio n’a changé. Les vérifications navigateur rapportées ici utilisent le mouvement normal.
