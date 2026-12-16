import { connectDatabase, disconnectDatabase } from "../core/config/db.js";
import { loadEnv } from "../core/config/env.js";

const env = loadEnv();
if (env.NODE_ENV === "production") {
  throw new Error("Le seed est interdit en production");
}

await connectDatabase(env.MONGO_URI);
// Les commerces de démonstration seront ajoutés avec les modèles de la phase 2.
console.log("Connexion réussie. Aucune donnée à insérer pour le moment.");
await disconnectDatabase();
