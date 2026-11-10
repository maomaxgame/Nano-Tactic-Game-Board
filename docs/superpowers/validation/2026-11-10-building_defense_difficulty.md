# Validation — Difficultés de défense du bâtiment

## Périmètre

Plan : [building_defense_difficulty](../plans/2026-11-10-16h31-feature-building_defense_difficulty.md).

Seul `defend-building-timed` reçoit les trois niveaux. La vignette initiale est déjà sélectionnée en Facile/vert ; le premier clic passe à Moyen/orange, puis Difficile/rouge et Facile/vert. Une sélection depuis une autre vignette commence en Facile. Le choix en cours d'édition reste distinct de celui de la partie lancée.

Les PV maximum sont définis une fois au début de la partie et le bâtiment commence à 100 %. La durée, les ennemis initiaux et chaque vague suivent les valeurs et les calendriers du plan. Le niveau moyen n'ajoute aucune vague au tour 20.

## Vérifications automatisées

- Baseline avant modification : `pnpm test` — 44 tests Node passent, 0 échec, 1 contrôle audio optionnel ignoré ; `pnpm lint` et `pnpm build` passent.
- TDD moteur : huit contrôles de difficulté échouent avant ajout des règles, puis passent. Les tests couvrent les deux bornes de chaque intervalle, les paramètres stables, les effectifs et types ordinaires, 36 cartes générées, les calendriers exacts et leur annonce, les tailles de vagues tirées séparément, le dernier tour complet, les victoires anticipées, les défaites prioritaires, les arrivées bloquées/réduites et le HUD dynamique.
- TDD interface : le scénario Chrome échoue avant ajout du sélecteur. Après la précision de l'utilisateur sur la présélection, le scénario modifié échoue à nouveau sur le premier clic, puis passe après correction.
- Suite finale sur la branche : `pnpm test` — **45 tests passent, 0 échec, 1 contrôle audio optionnel ignoré**.
- `pnpm lint`, `pnpm build` et `git diff --check` passent.

Le contrôle audio ignoré est le test de signal décodé, activé séparément par `SFX_SIGNAL_TEST=1`. Les sons du jeu n'ont pas été modifiés.

## Google Chrome

Serveur lancé avec `pnpm test:browser`. Scénarios réellement ouverts dans Google Chrome, résultats finaux lus dans leur interface :

| Scénario | Résultat |
| --- | --- |
| `/tests/difficulty.html` | 7 contrôles réussis |
| `/tests/objectives.html` | PASS — 19 contrôles des objectifs, mouvement normal |
| `/tests/menu-flow.html` | PASS — 8 contrôles du menu principal |
| `/tests/objective-visibility.html` | PASS — 5 contrôles de lisibilité, mouvement normal |
| `/tests/missions.html` | All 10 mission browser checks passed |

Le nouveau scénario vérifie la présélection et le cycle des bordures/libellés, la sélection depuis un autre objectif, les flèches/Home, le lancement par défaut, les trois niveaux transmis au moteur, le maximum après dégâts, le survol, la description accessible, la jauge à 100 % puis 60 %, l'annulation d'un nouveau choix, le redémarrage, le redimensionnement et la vue à 360 px.

Inspection manuelle supplémentaire sur l'application réelle : premier clic Facile → Moyen, activation avec Entrée et Espace, boucle complète, sélection de quatre classes et lancement en Difficile. Le HUD affiche le niveau et la durée tirée ; le plateau reste isométrique et le HUD reste plat.

## Captures

- [Carrousel bureau, Moyen après le premier clic](../../screenshots/building-defense-difficulty-desktop.png).
- [Carrousel à 360 px, Difficile](../../screenshots/building-defense-difficulty-mobile.png).
- [Partie réelle en Difficile, bâtiment à pleine vie et durée tirée](../../screenshots/building-defense-difficulty-board.png).

## Revue et limites

Revue indépendante du diff `a327e55..126b863` : aucune anomalie actionnable, aucun comportement écarté de la revue. Le scénario complet des objectifs a ensuite confirmé ses 19 contrôles après la correction du premier clic.

Aucune dépendance, aucun artwork et aucune difficulté pour les autres objectifs ajoutés. Les effets audio optionnels et les navigateurs autres que Google Chrome n'ont pas été vérifiés.
