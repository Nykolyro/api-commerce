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
| `JWT_SECRET`   | oui         | signature des jetons d'accès, 32 caractères minimum                    |
| `PORT`         | non         | port de l'API, `3000` par défaut                                       |
| `CORS_ORIGINS` | non         | origines web autorisées, séparées par des virgules ; aucune par défaut |
| `NODE_ENV`     | non         | `development`, `test` ou `production`                                  |

`npm run seed` crée un commerce de démonstration par métier, uniquement si la base est vide, avec un gérant `gerant@<métier>.demo.test`. Leur mot de passe commun est celui de la variable `SEED_PASSWORD` (12 caractères minimum), que le script n'affiche pas.

`npm test` lance sa propre base MongoDB temporaire. Le premier lancement télécharge MongoDB (environ 900 Mo sous Windows).

## Routes

| Route (sous `/api/v1`)                                     | Accès    | Rôle                                                           |
| ---------------------------------------------------------- | -------- | -------------------------------------------------------------- |
| `GET /business-types`                                      | public   | métiers disponibles et leurs réglages                          |
| `POST /businesses`                                         | public   | inscription : crée le commerce et son gérant, ouvre la session |
| `POST /auth/login`                                         | public   | connexion par email et mot de passe                            |
| `POST /auth/refresh`, `POST /auth/logout`                  | public   | renouveler, fermer une session                                 |
| `GET /auth/me`, `POST /auth/password`                      | connecté | profil, changement de mot de passe                             |
| `GET /businesses/:businessId`                              | membre   | lire le commerce                                               |
| `PATCH /businesses/:businessId`                            | gérant   | modifier                                                       |
| `PATCH /businesses/:businessId/modules`                    | gérant   | activer ou désactiver, ex. `{ "devis": true, "stock": false }` |
| `GET /businesses/:businessId/shops`, `GET …/shops/:id`     | membre   | boutiques ; un employé ne voit que les siennes                 |
| `POST`, `PATCH`, `DELETE /businesses/:businessId/shops…`   | gérant   | créer, modifier, désactiver                                    |
| `GET`, `POST /businesses/:businessId/users`                | gérant   | lister, créer des utilisateurs                                 |
| `GET`, `PATCH`, `DELETE /businesses/:businessId/users/:id` | gérant   | lire, modifier, désactiver                                     |
| `POST /businesses/:businessId/users/:id/password`          | gérant   | réinitialiser un mot de passe                                  |
| `GET /businesses/:businessId/categories`                   | membre   | catégories du catalogue (lecture seule avant la phase 4)       |

Inscription :

```json
{
  "name": "Salon Lumière",
  "type": "coiffure",
  "manager": {
    "name": "Camille",
    "email": "camille@exemple.fr",
    "password": "au moins 12 caractères"
  }
}
```

L'inscription et la connexion renvoient un `accessToken` (JWT de 15 minutes, à envoyer dans `Authorization: Bearer …`) et un `refreshToken` (30 jours, à usage unique : chaque renouvellement en donne un nouveau, et réutiliser un ancien ferme toute la session).

Sécurité :

- mots de passe hachés en argon2id, jamais renvoyés ;
- rôles `gerant`, `employe`, `comptable` (matrice dans `src/features/access/roles.ts`), vérifiés en base à chaque requête : désactiver un compte ou changer son rôle s'applique immédiatement ;
- un utilisateur n'accède qu'à son commerce : tout autre `businessId` répond `404` ;
- changer ou réinitialiser un mot de passe invalide toutes les sessions de l'utilisateur ;
- connexion limitée à 10 tentatives par 15 minutes et inscription à 10 par heure, par adresse IP. Le compteur est en mémoire, propre à chaque instance de l'API.

Les taux de TVA sont des entiers en centièmes de pour cent : `2000` = 20 %, `550` = 5,5 %.

## Architecture

- `src/core/` : technique transverse (configuration, base, erreurs, HTTP, sécurité). N'importe jamais une feature.
- `src/features/` : un dossier par fonctionnalité métier, importé uniquement par son `index.ts`. ESLint bloque les autres imports.
- `src/features/index.ts` : le registre. Y ajouter une feature suffit à la monter sous `/api/v1/businesses/:businessId`. Si elle déclare un `module`, ses routes répondent `403` quand il est désactivé.
- `src/features/business-types/presets.ts` : les métiers. En ajouter un revient à ajouter une entrée.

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
