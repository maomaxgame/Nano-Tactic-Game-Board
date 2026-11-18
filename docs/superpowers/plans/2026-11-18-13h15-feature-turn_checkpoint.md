# Reprendre au début du dernier tour joueur

Branche `maxime_a/2026_11_18/13h15_feature_turn_checkpoint`

Base commit `1cdc2c26ac7fdeac5477746b35ecca7bc896084f`

« Continuer » recharge la carte de départ. En campagne, enregistrer le début du tour joueur après la résolution complète du tour ennemi, y compris l’ouverture. Après rechargement, « Continuer » reprend au dernier point enregistré. « Recommencer » restaure le déploiement et les PV initiaux.

- Ajouter d’abord à `tests/campaign.html` un rechargement après le deuxième tour joueur et une modification intermédiaire. Vérifier les positions, les PV, les statuts, les objectifs, les intentions et le numéro de tour, puis l’absence de double gain et le recommencement depuis le déploiement. Préserver le scénario de reprise avant le premier tour pour les sauvegardes anciennes.
- Ajouter à la mission persistée un point de reprise facultatif. Conserver le déploiement existant et l’identité de mission pour le bilan. Sérialiser les intentions avec la position de leurs acteurs et les rattacher aux unités restaurées. Valider ce point au chargement et revenir au déploiement si lui seul est illisible.
- Enregistrer dans `src/main.ts` après le retour durable en phase joueur. En reprise de bataille, rendre la main sans rejouer les arrivées. Le mode Test, les gains et le nombre de soldats engagés gardent leurs règles. Annuler le point lors d’un recommencement explicite et distinguer la nouvelle exécution pour rejeter les sauvegardes ou bilans retardataires de l’ancienne.
- Couvrir dans `src/player-progress.test.ts` le format antérieur, l’immutabilité du point, la restauration des intentions, le point malformé, le recommencement, une autre instance du jeu et les gains crédités une fois.
- Exécuter `pnpm test`, `pnpm lint`, `pnpm build` et Chrome headless muet avec `campaign boss-campaign tactical-flow objectives` avant et après squash local. Vérifier un rechargement réel dans la fixture de campagne.
