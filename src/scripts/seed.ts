import mongoose from "mongoose";
import { connectDatabase, disconnectDatabase } from "../core/config/db.js";
import { loadEnv } from "../core/config/env.js";
import { BUSINESS_TYPES, getPreset } from "../features/business-types/index.js";
import { createBusiness } from "../features/businesses/index.js";
import { businessCreatedHooks, features } from "../features/index.js";

const env = loadEnv();
if (env.NODE_ENV === "production") {
  throw new Error("Le seed est interdit en production");
}

await connectDatabase(env.MONGO_URI);
try {
  if (
    (await mongoose.connection.collection("businesses").countDocuments()) > 0
  ) {
    console.log("La base contient déjà des commerces : rien n'a été ajouté.");
  } else {
    for (const type of BUSINESS_TYPES) {
      const business = await createBusiness(
        { type, name: `${getPreset(type).label} (démo)` },
        businessCreatedHooks(features),
      );
      console.log(`${business.name} : ${business.id}`);
    }
  }
} finally {
  await disconnectDatabase();
}
