# Validation : défense des civils sans limite

## Périmètre

Plan : `../plans/2026-11-10-18h43-feature-unlimited_civilian_defense.md`.

La mission `defend-civilians-unlimited` utilise désormais une difficulté fixe : Facile = 3 civils et 3–5 ennemis ; Moyen = 2 et 5–7 ; Difficile = 1 et 7–9. Tous les civils sont alliés, contrôlables et commencent à 5 PV. Les types ennemis, leur placement et leurs caractéristiques utilisent le générateur existant.

La vignette expose le cycle 1→2→3→1, le niveau, les effectifs, les PV, l'élimination de tous les ennemis et la nécessité d'un Civil survivant. Le HUD existant affiche le niveau et la progression réels. Aucune modification des règles communes de résultat ou de renforts n'a été nécessaire.

## Couverture des critères du prompt

| Critère | Preuve |
| --- | --- |
| 1. Nombre de civils, 5 PV, contrôle | Matrice des trois difficultés dans `src/difficulty.test.ts` ; déplacement réel sans soldats dans ce module et dans `tests/difficulty.html` |
| 2. Bornes inclusives et types ennemis | Tirages déterministes 0/.5/.99999 pour les neuf effectifs attendus ; cinq rôles ordinaires et leurs PV, trois fléchettes du Medic ; douze cartes générées par niveau à l'effectif maximal |
| 3. Victoire avec pertes partielles | Résolution avec un seul Civil survivant et tous les ennemis éliminés, avec et sans soldats |
| 4. Défaite malgré des soldats vivants | Matrice des résultats sur les trois niveaux ; perte du dernier Civil prioritaire |
| 5. Poursuite sans soldats | Déplacement réel du dernier Civil, changement de tour, mission active puis victoire après élimination ennemie |
| 6. Aucune victoire sans les deux conditions | Matrice Civil/ennemis survivants ; véritable grenade tuant le dernier Civil et le dernier ennemi pendant la même attaque : défaite |
| 7. Aucune échéance | Trente tours complets par difficulté, paramètres stables, aucun compteur, renfort, avertissement ou résultat automatique |
| 8. Autres objectifs préservés | Suite automatisée existante et scénarios Chrome ci-dessous, dont les calendriers de défense civile temporisée |

## Baseline et TDD

- Baseline : `pnpm test` réussi, 45 entrées Node réussies, zéro échec, un contrôle audio facultatif ignoré ; `pnpm lint` et `pnpm build` réussis.
- Baseline Chrome : 20 contrôles de difficulté réussis.
- RED moteur : six cas de difficulté et l'ancien test de génération Facile échouent avant le branchement de la table.
- GREEN moteur : tests ciblés puis `pnpm test` réussis ; pas de modification de `updateResult` ni du calcul de HUD.
- RED interface : après les 20 contrôles existants, le nouveau scénario échoue avec `civils sans limite sélectionnés au clavier en Facile` avant modification du sélecteur.
- GREEN interface : 27 contrôles de difficulté réussis ; `pnpm lint` et `pnpm build` réussis.

## Google Chrome

Serveur lancé avec `pnpm test:browser` sur `http://127.0.0.1:5174`. Chaque scénario a été ouvert dans Google Chrome, puis son état terminal a été lu dans l'interface native via CUA.

| Scénario | Résultat sur la branche |
| --- | --- |
| `/tests/difficulty.html?run=unlimited-green` | 27 contrôles réussis |
| `/tests/objectives.html?run=unlimited-green` | 19 contrôles réussis, mouvement normal |
| `/tests/objective-visibility.html?run=unlimited-green` | 5 contrôles réussis, mouvement normal |
| `/tests/menu-flow.html?run=unlimited-green` | 8 contrôles réussis |
| `/tests/deployment.html?run=unlimited-green` | 7 contrôles réussis |

Inspection visuelle : vignette Difficile complète et lisible à 360 px, HUD plat avec `1/1` et condition d'élimination, carte isométrique, commandes et jauges conservées. Sur la vraie interface de bureau (`/?inspect=unlimited-civilians`), Entrée puis Espace activent successivement Moyen et Difficile en conservant le focus. Les captures natives CUA de la vignette mobile, de la vignette bureau et du HUD mobile sont jointes à la session de travail.

## Vérification complète et revue finale

Après intégration du dernier `main` local (déjà à jour), `pnpm test` réussit : 45 entrées Node réussies, zéro échec, un contrôle audio facultatif ignoré. `pnpm lint`, `pnpm build` et `git diff --check` réussissent également.

Revue indépendante de `c08b24ada569e1022135c826584030b228ef46c4..fb1790cea3ed83c4995f9d4c8abb4e9ce2b532be` : aucun défaut critique, important ou mineur ; aucun point refusé à juger. Le relecteur a suivi les chemins de génération, déploiement, sélection/redémarrage, résultats, vagues et HUD. Son contrôle supplémentaire en lecture seule sur 250 graines de cartes 10×12 aux trois difficultés confirme les effectifs et au moins quatre cases de déploiement libres dans les 750 cas.

La dernière modification avant squash porte uniquement sur ce compte rendu et les cases du plan ; le code et les scénarios sont ceux vérifiés et relus. Le SHA du squash et les résultats de vérification sur `main` sont rapportés dans la réponse finale.

## Limites

Le contrôle audio décodé reste facultatif et ignoré par la commande standard, comme avant la modification. Aucun son du jeu, asset, style, dépendance, fichier de configuration ou comportement des autres objectifs n'a été modifié. Les captures ont été inspectées dans la session ; aucun PNG supplémentaire n'est versionné. Aucun push ni déploiement n'est demandé.
