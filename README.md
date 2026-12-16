# api-commerce

API de gestion multi-commerces (Node.js, TypeScript, Hono).

## Démarrage

Prérequis : Node.js 26.

```sh
npm install
npm run dev
```

L'API répond sur `http://localhost:3000/health`. Le port se change avec la variable d'environnement `PORT`.

## Contribuer

On ne pousse jamais directement sur `main` :

1. créer une branche : `git switch -c feat/ma-fonctionnalite` ;
2. pousser la branche et ouvrir une pull request ;
3. attendre que la vérification `CI` soit verte, puis fusionner en squash.

`npm install` active un hook Git local qui refuse les push directs sur `main`.

## CI/CD

- **Pull request** : format, lint, types, tests, build, audit npm, recherche de secrets (Gitleaks), analyse statique (Semgrep) et démarrage de l'image Docker.
- **Fusion sur `main`** : mêmes contrôles, puis publication de l'image sur `ghcr.io/nykolyro/api-commerce`.

La règle de protection de `main` est décrite dans `.github/rulesets/main.json`. Pour la créer sur GitHub :

```sh
gh api -X POST repos/Nykolyro/api-commerce/rulesets --input .github/rulesets/main.json
```
