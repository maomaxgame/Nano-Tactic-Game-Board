# Validation de la refonte des menus

Demande : `../../documents/my_request/request_model.md`.
Plan : [2026-11-13-16h54-feature-menu_redesign.md](superpowers/plans/2026-11-13-16h54-feature-menu_redesign.md).

## Présentation et périmètre

Les menus utilisent des panneaux rectangulaires ardoise, des cadres fins, une typographie monospace locale pour les titres et commandes, et des accents verts pour les actions. Les récompenses et avertissements gardent leurs couleurs et libellés. Les textes descriptifs restent en sans-serif.

Trois feuilles CSS existantes ont été modifiées : `src/style.css`, `src/clinic-panel.css` et la partie fiche de mission de `src/world-map.css`. Aucun changement de TypeScript de production, dépendance, police téléchargée ou asset ajouté. Le CSS de production compressé passe de 16,93 à 17,26 ko (+0,33 ko) ; les tailles JavaScript rapportées par Vite restent identiques. Les boutons partagés du HUD restent hors des règles de dimensions réservées aux menus.

| Écrans / capacités préservés | Contrôles navigateur |
| --- | --- |
| Menu principal, continuer, nouvelle partie et confirmation, retours et focus | `menu-flow`, `campaign`, `menu-layout` |
| Options communes, volume, musique et bruitages indépendants, menu en combat | `menu-flow`, `audio-options` |
| Objectifs, huit variantes, difficultés, flèches clavier, équipe et départ bloqué sans sélection | `menu-flow`, `objectives`, `difficulty`, `panel-clarity`, `menu-layout` |
| Clinique et caserne, Test et campagne, achats, refus, soldes et sauvegardes | `services`, `services-integration`, `clinic`, `panel-clarity`, `menu-layout` |
| Fiches QG, objectifs, gains et BOSS | `world-map-cards`, `world-map-navigation`, `boss-campaign` |
| Carte complète, marqueurs et introduction des services | `world-map`, `world-map-viewport`, `services` |
| Réglages de taille et validations | `menu-flow`, `difficulty`, `map-combat` |
| Victoire, défaite, bonus, portefeuille et avertissements | `economy`, `panel-clarity`, `missions`, `boss-campaign` |
| Disposition du HUD, carte isométrique, unités, déploiement et indicateurs tactiques | `hud-clarity`, `tactical-readability`, `isometric`, `deployment`, autres scénarios de combat |

## Vérifications

Commandes exécutées depuis `nano-tactic-game-board-front/`, avec Node v26.0.0 et pnpm 10.20.0 :

| Commande | Avant | Après, branche de travail |
| --- | --- | --- |
| `pnpm test` | 51 réussis, 0 échec, 1 ignoré | 51 réussis, 0 échec, 1 ignoré |
| `pnpm lint` | Code de sortie 0 | Code de sortie 0 |
| `pnpm build` | Code de sortie 0 | Code de sortie 0 |
| `pnpm test:browser` puis lancement réel des scénarios dans Chrome | 38/38 scénarios réussis | 39/39 scénarios réussis |
| `tests/audio-options.html`, bouton Run | 5/5 groupes réussis | 5/5 groupes réussis |

Les journaux complets sont dans `../../documents/my_request/previews/menu-redesign/` : `baseline-{test,lint,build}.log`, `final-{test,lint,build}.log`, `baseline-browser.txt`, `final-browser.txt`, `baseline-audio.txt` et `final-audio.txt`. La [capture du résultat final Chrome](../../documents/my_request/previews/menu-redesign/final-browser.jpg) confirme les 39 scénarios réussis. Le serveur seul ne constitue pas un résultat : les statuts des pages ont été lus dans Google Chrome natif.

Le nouveau scénario `menu-layout` est inclus dans la suite complète et la sélection `?world`. Il vérifie les rectangles réels, les libellés sans débordement, l'accès par défilement, le focus et les retours. Son premier passage a échoué parce que le bouton Annuler sortait de la confirmation à 320 × 480. Après retour à la ligne des actions, les trois groupes initiaux passent. La revue a demandé un contrôle complémentaire des services à 360 × 240 ; ce contrôle passe après avoir permis le défilement du dialogue entier sous 350 px de hauteur. Les six combinaisons clinique/caserne et taille sont vérifiées sans relâcher les assertions existantes.

Les formats du nouveau test sont 1440 × 900, 768 × 1024, 320 × 480, 640 × 360 et 360 × 240 CSS px. Les scénarios existants ajoutent notamment 1280 × 720, 1200 × 820, 960 × 720 et des formats mobiles de carte. Les menus, services et fiches ont été inspectés visuellement dans Chrome, avec navigation souris et clavier, focus visible, Échap, retours, états désactivés et texte défilant. Les tests utilisent des iframes aux dimensions explicites.

## Captures

La fenêtre du jeu mesure 1440 × 788 CSS px, avec DPR 2 (mesuré dans le statut du test). Toutes les captures natives sont des JPEG de 2880 × 1750 pixels, avec la même fenêtre Chrome. Les vues du jeu occupent la fenêtre ; les fixtures HUD/rapport utilisent un viewport de 1200 × 720 CSS px. Les vues carte/fiche passent par la fixture à graine fixe `tests/world-map-frame.html`, avec la mission de Nacre sélectionnée. Les captures ne modifient pas les images du jeu.

| État | Avant | Après |
| --- | --- | --- |
| Menu initial sans campagne | [Avant](../../documents/my_request/previews/menu-redesign/before-main.jpg) | [Après](../../documents/my_request/previews/menu-redesign/after-main.jpg) |
| Options, volume 100 %, deux canaux actifs | [Avant](../../documents/my_request/previews/menu-redesign/before-options.jpg) | [Après](../../documents/my_request/previews/menu-redesign/after-options.jpg) |
| Test, premier objectif en Facile | [Avant](../../documents/my_request/previews/menu-redesign/before-objectives.jpg) | [Après](../../documents/my_request/previews/menu-redesign/after-objectives.jpg) |
| Cinq classes du Test, aucune sélection | [Avant](../../documents/my_request/previews/menu-redesign/before-team.jpg) | [Après](../../documents/my_request/previews/menu-redesign/after-team.jpg) |
| Clinique Test, 300 pièces, Pusher à 8/10 PV | [Avant](../../documents/my_request/previews/menu-redesign/before-clinic.jpg) | [Après](../../documents/my_request/previews/menu-redesign/after-clinic.jpg) |
| Rapport de victoire et récompenses | [Avant](../../documents/my_request/previews/menu-redesign/before-result.jpg) | [Après](../../documents/my_request/previews/menu-redesign/after-result.jpg) |
| Map-monde préservée | [Avant](../../documents/my_request/previews/menu-redesign/before-world.jpg) | [Après](../../documents/my_request/previews/menu-redesign/after-world.jpg) |
| Même mission de Nacre, Difficile | [Avant](../../documents/my_request/previews/menu-redesign/before-briefing.jpg) | [Après](../../documents/my_request/previews/menu-redesign/after-briefing.jpg) |
| Même HUD de combat et projection | [Avant](../../documents/my_request/previews/menu-redesign/before-hud.jpg) | [Après](../../documents/my_request/previews/menu-redesign/after-hud.jpg) |

Vues complémentaires : [caserne](../../documents/my_request/previews/menu-redesign/after-barracks.jpg), [caserne à 320 × 480](../../documents/my_request/previews/menu-redesign/after-barracks-mobile.jpg), [équipe à 320 × 480](../../documents/my_request/previews/menu-redesign/after-team-mobile.jpg), [réglages de carte](../../documents/my_request/previews/menu-redesign/after-map-settings.jpg), [menu de combat](../../documents/my_request/previews/menu-redesign/after-pause.jpg). L'offre de recrutement est aléatoire ; ses captures ne constituent pas une comparaison de stock identique.

Les sauvegardes du profil Chrome habituel ont été préservées en effectuant les tests dans une fenêtre de navigation privée. Les fixtures restaurent également leur sauvegarde temporaire.

## Limites et intégration

- Le contrôle audio décodé `decoded effects have action bodies, quiet edges, and a restrained UI mix` est déjà ignoré par défaut dans `pnpm test` ; son mode optionnel n'a pas été lancé, car les assets audio sont inchangés.
- Le serveur Vite émet au démarrage un avertissement de scan des imports virtuels de fixtures. Il est présent avant la refonte et n'empêche pas le service des pages ni les résultats navigateur.
- Validation des tailles dans Chrome sur ordinateur ; aucun appareil tactile physique testé.
- Revue indépendante : aucun point critique ou mineur ; accès aux services à 360 × 240 corrigé et vérifié par un test échouant avant la correction puis passant après. Aucun point de revue restant.
- Squash fonctionnel local : `dbc3c2702c6338698899c32246d09aeeae4f0216`. Tests (51 réussis, 1 contrôle optionnel ignoré), lint et build passent sur ce premier résultat `main`. Pour le commit final, voir le journal `../../documents/my_request/previews/menu-redesign/main-verification.json`, qui indique le commit vérifié et les résultats exacts des commandes. La branche de plan est conservée ; aucun push ni déploiement.
