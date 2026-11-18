# Ouvrir le terrain des missions d’Aster

Branche `maxime_a/2026_11_18/13h02_feature_open_terrain`

Base commit `e4ede1706fd8af25fed1cf54493acfb89ac6926e`

Les offres vérifiées dans les six régions utilisent deux rangées de ponts et une rivière traversante. Les missions ordinaires d’Aster doivent offrir un relief ouvert où le joueur peut se déplacer sans emprunter ces passages obligés.

- Ajouter dans `src/map.ts` une configuration de terrain ouverte qui réutilise les cases de sol, les forêts, les montagnes et les règles existantes de placement. Dans `src/world-map.ts`, l’appliquer aux offres ordinaires d’Aster. Garder l’arène du BOSS et les autres régions avec leur rivière et leurs ponts. Aucune nouvelle illustration.
- Écrire d’abord dans `src/world-map.test.ts` le contrôle des terrains régionaux sur plusieurs graines. Vérifier le déploiement complet, la continuité du terrain depuis ses cases, l’accès aux abords des objectifs positionnés et les deux extrémités et chaque pas des itinéraires d’escorte. Couvrir des missions d’escorte d’Aster et conserver les vérifications de déterminisme, de difficulté et de disponibilité du BOSS.
- Vérifier dans Chrome une offre d’Aster et une offre avec rivière du QG au déploiement. Contrôler les scénarios `world-map-cards world-map-progression campaign` et capturer la carte d’Aster jouable en isométrique. Exécuter `pnpm test`, `pnpm lint` et `pnpm build` avant et après le squash local.
