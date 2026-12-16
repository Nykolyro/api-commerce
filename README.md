# api-commerce

API de gestion multi-commerces (Node.js, TypeScript, Hono).

## Démarrage

Prérequis : Node.js 26 et Docker.

```sh
npm install
cp .env.example .env   # puis renseigner JWT_SECRET
docker compose up -d --wait
npm run dev
```

`GET http://localhost:3000/health` répond `200` si l'API et la base fonctionnent, `503` si la base est indisponible.

| Variable       | Obligatoire | Rôle                                                                   |
| -------------- | ----------- | ---------------------------------------------------------------------- |
| `MONGO_URI`    | oui         | connexion MongoDB, en replica set pour les transactions                |
| `JWT_SECRET`   | oui         | signature des jetons (phase 3), 32 caractères minimum                  |
| `PORT`         | non         | port de l'API, `3000` par défaut                                       |
| `CORS_ORIGINS` | non         | origines web autorisées, séparées par des virgules ; aucune par défaut |
| `NODE_ENV`     | non         | `development`, `test` ou `production`                                  |

## Architecture

- `src/core/` : technique transverse (configuration, base, erreurs, HTTP). N'importe jamais une feature.
- `src/features/` : un dossier par fonctionnalité métier, importé uniquement par son `index.ts`. ESLint bloque les autres imports.
- `src/features/index.ts` : le registre. Y ajouter une feature suffit à la monter sous `/api/v1/businesses/:businessId`.

Toutes les erreurs ont la forme `{ "error": { "code": "STOCK_INSUFFICIENT", "message": "..." } }`.

## Contribuer

On ne pousse jamais directement sur `main` :

1. créer une branche : `git switch -c feat/ma-fonctionnalite` ;
2. pousser la branche et ouvrir une pull request ;
3. attendre que la vérification `CI` soit verte, puis fusionner en squash.

`npm install` active un hook Git local qui refuse les push directs sur `main`.

## CI/CD

- **Pull request** : format, lint, types, tests, build, audit npm, recherche de secrets (Gitleaks), analyse statique (Semgrep) et démarrage de l'image Docker.
- **Fusion sur `main`** : mêmes contrôles, puis publication de l'image sur `ghcr.io/nykolyro/api-commerce`.

La règle de protection de `main` est active sur GitHub. `.github/rulesets/main.json` en garde une copie versionnée : modifier ce fichier ne change pas la règle sur GitHub.
