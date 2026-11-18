# Consulter le terrain avant de choisir l’équipe

Branche `maxime_a/2026_11_18/12h50_feature_mission_preview`

Base commit `7d0895c33693df9922fe0818018748e2452c6c80`

Le terrain de l’offre de mission se découvre au déploiement bien qu’il soit déjà généré. Dans la fiche de mission du QG, ouvrir un aperçu isométrique avant d’engager l’équipe.

- Ajouter un contrôle natif à la fiche dans `src/world-map-screen.ts`. L’aperçu reste replié à l’ouverture et suit la mission sélectionnée. Conserver l’accès aux objectifs, aux gains, à la fermeture et au bouton de lancement sur écran court.
- Construire la miniature depuis le `Game` exact de l’offre avec `projectCell` et `deploymentCells`. Distinguer sol, forêt, montagne, eau, ponts et cases de déploiement. Placer les cibles, civils, l’escorte, son extraction et le boss lorsqu’ils sont connus. Légender les symboles et fournir une description accessible. Garder les contrôles à plat et le plateau joué isométrique.
- Adapter `tests/world-map-cards.html` et `tests/campaign.html` d’abord pour reproduire l’absence d’aperçu. Vérifier les positions du terrain et les repères, le changement d’offre et la correspondance de la miniature avec le déploiement effectivement chargé. Tester l’ouverture par clavier et tactile avec Chrome et inspecter le rendu à 1280, 390 et 320 px.
- Référence et validation avec `pnpm test:browser world-map-cards world-map-navigation world-map-viewport campaign`. Exécuter `pnpm test`, `pnpm lint`, `pnpm build` avant et après squash local. Conserver les changements préexistants du runner de tests.
