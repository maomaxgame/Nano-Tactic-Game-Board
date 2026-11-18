# Tests navigateur

Pour une boucle rapide hors navigateur, lance `pnpm test:unit`. La commande complète `pnpm test` inclut aussi les tests d'intégration du déploiement.

Depuis la racine du front-end :

```sh
pnpm test:browser
pnpm test:browser campaign tactical-flow
pnpm test:browser --reduced tactical-flow
```

La première commande exécute la suite de régression de `browser-checks.html`. Les commandes ciblées acceptent les noms des scénarios sans l'extension `.html`. Chaque exécution démarre son propre serveur de fixtures sur un port local libre et réutilise une instance de Google Chrome sans fenêtre, en sourdine, avec un profil temporaire. Le terminal affiche les résultats et la commande échoue si un scénario échoue ou n'atteint pas de verdict.

Utilise `--reduced` avec les scénarios qui vérifient ce mode. Certaines fixtures, dont `services` et `services-integration`, vérifient la séquence animée en mouvement normal.

Installe Google Chrome ou indique le chemin de son exécutable avec `CHROME_BIN`. Sur macOS, la commande cherche Chrome dans `/Applications` par défaut.

Pour inspecter une fixture manuellement, lance `pnpm test:browser:serve` et ouvre `http://127.0.0.1:5174/tests/browser-checks.html` ou la page du scénario dans Chrome.
