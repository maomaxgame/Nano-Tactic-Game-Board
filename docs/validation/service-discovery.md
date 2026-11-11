# Première découverte des services — validation

## Comportement final

La clinique conserve sa position initiale `left:13%;top:31%`. La caserne passe au-dessus, sur la terre claire, à `left:15%;top:16%`, après le léger décalage vers le bas et la droite demandé pendant la vérification visuelle. Son libellé est placé à droite pour éviter de déplacer la clinique ou de masquer les deux services sur petit écran. Les six capitales ne changent pas de position.

La première découverte présente successivement la caserne, la clinique et un récapitulatif pendant 1 600 ms chacun. Un bandeau visible explique leur usage ; un halo et deux légères pulsations mettent en évidence le marqueur correspondant. Aucun son ou dialogue ajouté. Aucun déplacement automatique du focus.

La découverte reste mémorisée dès son lancement, avec le mécanisme existant. Fermer la carte, sélectionner une mission ou ouvrir un service nettoie l’introduction et laisse les deux services disponibles. Un survol de souris qui ne gêne pas l’annonce la laisse se terminer ; une fiche recouvrant le bandeau l’interrompt.

En réduction des animations, les deux services sont immédiatement visibles, sans mouvement ni fondu, avec un récapitulatif statique de 4 800 ms.

## Preuves

| Exigence | Vérification |
| --- | --- |
| Clinique inchangée et caserne au-dessus, légèrement à droite | `tests/services.html` vérifie la position initiale de la clinique, l’ordre spatial et la séparation des boutons sur 1280×720, 640×360 et 320×480 ; parcours réel dans `tests/services-integration.html`. |
| Messages visibles au bon moment, halo temporaire et récapitulatif | Tests de chaque phase sur les vrais composants, avec progression des animations du navigateur ; captures natives Chrome ci-dessous. |
| Carte stable et focus préservé | Dimensions et position de la zone de carte comparées pendant et après l’annonce ; élément actif comparé avant et après les phases. |
| Fermeture et navigation pendant chaque phase | Tests de fermeture, sélection de mission, ouverture du service et survol avec fiche recouvrante dans chacune des deux phases ; aucune animation ni reprise tardive après réouverture/rechargement. |
| Survol sans interruption prématurée | Régression observée en échec avant correction, puis annonce et animation conservées lors d’un survol sans chevauchement. |
| Réduction des animations | Services immédiatement accessibles, zéro animation, notification visible puis retirée et absence de rejeu. |
| Petits écrans et six missions | Contrôles des libellés entiers et séparés, du bandeau sans débordement et des six offres toujours présentes sur trois formats. |
| Services existants et sauvegarde | Tests de recrutement, solde, refus, fermeture clavier et rechargement conservés ; pas de changement de modèle ou de version de sauvegarde. |
| Campagne et Test isolés | Scénario réel de premier résultat, messages caserne/clinique, réouverture sans rejeu et parcours existant d’achats/soins conservés. |

La référence avant modification donne 50 tests réussis, aucun échec et un test audio optionnel ignoré ; lint et build réussissent. Les scénarios existants Services et Services Intégration passent avant modification.

Échecs de régression observés avant corrections : annonce invisible ; clinique déplacée ; caserne pas encore décalée vers la droite ; survol interrompant prématurément la découverte. Les attentes de position initiale de la clinique, d’ordre spatial, de recadrage et d’absence de chevauchement sont conservées dans les tests finaux.

Commandes depuis la racine du dépôt frontal :

```sh
pnpm test
pnpm lint
pnpm build
pnpm test:browser
```

Les résultats terminaux des scénarios sont lus dans Google Chrome ; le serveur seul ne constitue pas une validation : `tests/services.html`, `tests/services-integration.html`, `tests/clinic.html`, `tests/campaign.html`, `tests/world-map.html`, `tests/world-map-cards.html`, `tests/world-map-navigation.html`, `tests/world-map-viewport.html` et `tests/world-map-progression.html`.

## Revue et choix de réalisation

Revue indépendante du code : aucun défaut concret identifié, verdict favorable sous réserve des contrôles finaux. La qualité visuelle et les annonces réelles d’un lecteur d’écran ont été laissées à la vérification du responsable de l’implémentation. Le rendu est inspecté dans Google Chrome ; rôle `status`, `aria-live`, noms accessibles et clavier sont contrôlés. VoiceOver n’a pas été exercé.

- Travail sur la branche du plan dans le checkout initial propre ; aucun changement utilisateur écarté.
- Le bandeau utilise la place des instructions, sans déplacer la carte ni couvrir les marqueurs. Le rappel d’aide est temporairement couvert pendant 4,8 secondes ; il reste accessible et le nombre de missions reste visible dans la légende.
- Un simple survol laisse la découverte se terminer tant que la fiche ne recouvre pas l’annonce. Les clics, actions clavier et ouvertures de service restent immédiats.
- Le déplacement initial de la clinique a été annulé selon la correction utilisateur ; seules la caserne et la présentation de son libellé changent d’emplacement.

Captures natives Chrome : [caserne](../screenshots/service-discovery-barracks.jpg), [clinique et disposition finale](../screenshots/service-discovery-clinic.jpg), [mobile](../screenshots/service-discovery-mobile.jpg). Les formats mobiles correspondent à l’iframe réelle du jeu.

## Résultats de validation

`pnpm test` : 50 réussites, aucun échec, un contrôle audio optionnel préexistant ignoré. `pnpm lint` et `pnpm build` : réussite. Les neuf scénarios Chrome listés ci-dessus atteignent leur état terminal PASS, avec la position finale de la caserne et la clinique à sa position initiale.

## Livraison

Branche : `maxime_a/2026_11_11/23h30_feature_improve_service_discovery`. Base locale : `4ecfbd36854303b82726ebba38ad30c38c33b381`. Livraison en un seul squash commit sur `main`, comprenant plan, implémentation, tests et preuves ; branche conservée, aucun push ni déploiement.

Le contrôle audio optionnel ignoré est préexistant et sans lien avec cette modification. Les résultats finaux de livraison et le SHA sont fournis dans le compte rendu.
