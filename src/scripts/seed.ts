import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../core/config/db.js";
import { loadEnv } from "../core/config/env.js";
import { signup } from "../features/auth/index.js";
import { BUSINESS_TYPES, getPreset } from "../features/business-types/index.js";
import { businessCreatedHooks, features } from "../features/index.js";

const env = loadEnv();
if (env.NODE_ENV === "production") {
  throw new Error("Le seed est interdit en production");
}

// Fourni par la personne qui lance le seed : le script n'affiche jamais de mot de passe.
const password = process.env.SEED_PASSWORD ?? "";
if (password.length < 12) {
  throw new Error(
    "Définir SEED_PASSWORD (12 caractères minimum) : mot de passe des gérants de démonstration",
  );
}

await connectDatabase(env.MONGO_URI);
try {
  if (
    (await mongoose.connection.collection("businesses").countDocuments()) > 0
  ) {
    console.log("La base contient déjà des commerces : rien n'a été ajouté.");
  } else {
    for (const type of BUSINESS_TYPES) {
      const { business, user } = await signup(
        {
          type,
          name: `${getPreset(type).label} (démo)`,
          manager: {
            name: "Gérant démo",
            email: `gerant@${type}.demo.test`,
            password,
          },
        },
        businessCreatedHooks(features),
      );
      console.log(`${business.name} : ${business.id} — ${user.email}`);
    }
  }
} finally {
  await disconnectDatabase();
}
