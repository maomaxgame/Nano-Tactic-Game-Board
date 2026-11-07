# Publication GitHub Pages

Depuis `nano-tactic-game-board-front/`, avec Node.js `^20.19.0` ou `>=22.12.0`, pnpm **10.20.0**, Git et `tar` :

```sh
pnpm run deploy
```

Utiliser **`pnpm run deploy`** : pnpm 10 possède une commande interne `deploy` qui prend priorité sur le script de `package.json`. Cette forme explicite conserve la version du projet. Le choix a été confirmé pendant l'implémentation. Voir la [documentation pnpm 10 sur les noms de scripts](https://pnpm.io/10.x/cli/run).

## Configuration initiale du remote

Vérifier le remote existant :

```sh
git remote -v
```

Uniquement si `origin` est absent, l'ajouter :

```sh
git remote add origin git@github-maomax:maomaxgame/Nano-Tactic-Game-Board.git
```

Conserver exactement cette URL, y compris l'alias SSH `github-maomax`. Si `origin` pointe ailleurs, arrêter et résoudre le conflit manuellement ; ne pas le remplacer automatiquement. Le script refuse un remote absent, plusieurs URL ou une URL de push différente. Il ne configure ni le remote ni SSH pendant le déploiement. L'accès SSH doit déjà permettre d'écrire dans ce dépôt.

## Source et contenu publié

Le script capture le dernier commit de la branche **locale `main`**, quelle que soit la branche courante. Pour publier une modification, il faut d'abord la committer et l'intégrer localement dans `main`.

Dans un répertoire temporaire privé sous le répertoire Git, il extrait ce commit, exécute `pnpm --ignore-workspace install --frozen-lockfile`, puis `pnpm --ignore-workspace build --base=/Nano-Tactic-Game-Board/`. Le build utilise ainsi ses propres sources et dépendances verrouillées. Il ignore les modifications non committées, les commits propres à une autre branche et les réglages workspace des répertoires parents. L'argument Vite assure le chargement des scripts, styles, sprites et sons sous `/Nano-Tactic-Game-Board/`, sans changer le comportement du développement local.

Si `main`, le remote ou le build sont invalides, le script termine avec une erreur avant de modifier `deploy` ou de pousser. Une branche `deploy` ouverte dans un worktree doit être libérée avant publication.

Un ancien `deploy` partageant des ancêtres avec `main`, ou contenant des fichiers hors de `docs/` autres que `README.md` et `LICENSE.md` à la racine dans son historique, est refusé. Un dernier commit propre ne suffit pas : le push publierait aussi les anciens commits. Le script ne réécrit pas cet historique automatiquement.

La branche `deploy` commence par un commit sans parent, sans historique de développement. Son arbre contient uniquement :

```text
README.md
LICENSE.md
docs/
  index.html
  assets/...
```

Le contenu de `dist/` est directement placé dans `docs/`, sans niveau `dist/` supplémentaire. Les fichiers `public/README.md` et `public/LICENSE.md`, conservés dans `main`, sont copiés par Vite à la racine de `dist/`. Le script de déploiement les déplace ensuite à la racine de la branche `deploy` : aucune copie ne reste dans `docs/`. Modifier ces fichiers en local plutôt que sur la branche distante générée. Chaque mise à jour remplace l'arbre publié : les anciens assets disparaissent, l'historique local propre à `deploy` reste conservé. Le script ne change ni la branche courante, ni les fichiers de travail, ni l'index, ni les fichiers non suivis. Il n'utilise pas de stash, reset, clean ou checkout pour publier.

## Push et reprise

Avant le build, le script lit le commit distant de `deploy` avec `git ls-remote`. Après préparation, il utilise ce commit comme valeur attendue pour le push :

```sh
git -c push.followTags=false push --force-with-lease=refs/heads/deploy:<sha-distant> origin refs/heads/deploy:refs/heads/deploy
```

`<sha-distant>` désigne le commit lu avant le build ; si la branche distante est absente, la valeur après le dernier `:` est vide. Le script remplace ainsi les commits ajoutés uniquement sur le remote par le build local, y compris les fichiers ajoutés à la racine de la branche distante. Si `deploy` change ou apparaît sur le remote pendant le build, Git refuse le push. Cette protection utilise le SHA capturé, même si un autre processus actualise `origin/deploy`.

**Seule `deploy` est poussée.** `main`, les branches de travail et de planification, leurs sources et leur historique restent locaux. Aucun tag, `--force` sans protection, push global (`--all`, `--mirror`) ou push sans branche explicite.

Si le build est identique, aucun commit vide n'est créé, mais le push reste exécuté. Si le push échoue, la commande termine avec une erreur ; le commit local `deploy` est conservé. Corriger l'accès ou vérifier la modification distante concurrente, puis relancer `pnpm run deploy` permet de pousser ce même commit avec une nouvelle valeur attendue.

Les commits de publication utilisent l'identité Git configurée et le sujet `chore: deploy <sha-main>`, sans attribution ajoutée. Un push réussi confirme l'envoi de la branche ; le déploiement GitHub Pages reste ensuite traité par GitHub.

Pendant le push, un verrou Git protège `deploy` contre les changements concurrents. Une modification survenue pendant le build annule la publication. Après un arrêt brutal, un éventuel verrou résiduel ne doit être retiré qu'après avoir vérifié qu'aucun déploiement ne tourne encore.

## GitHub Pages : une seule fois

Après le premier push de `deploy`, dans le dépôt GitHub :

1. Ouvrir **Settings → Pages**.
2. Dans **Build and deployment → Source**, choisir **Deploy from a branch**.
3. Choisir la branche **deploy** et le dossier **/docs**.
4. Cliquer sur **Save**.

Le site sera servi sous `https://maomaxgame.github.io/Nano-Tactic-Game-Board/`. Aucun workflow GitHub Actions à ajouter au dépôt. Référence : [configuration de la source de publication GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Vérifications locales

```sh
pnpm lint
pnpm test
pnpm build
```

`pnpm test` inclut les tests du déploiement ; `pnpm test:deploy` les lance seuls. Ils utilisent des dépôts temporaires et un remote local, sans accéder au dépôt GitHub : premier déploiement, mise à jour, assets obsolètes, contenu identique, source `main` isolée, état local préservé, remplacement de commits distants avec publication des notices à la racine de `deploy` et reprise avec cet historique, refus des changements distants concurrents, erreurs de build/remote/push, reprise et exclusion des branches et tags privés.
