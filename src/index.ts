import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { connectDatabase, disconnectDatabase } from "./core/config/db.js";
import { loadEnv } from "./core/config/env.js";

async function main() {
  const env = loadEnv();
  await connectDatabase(env.MONGO_URI);

  const app = createApp({
    corsOrigins: env.CORS_ORIGINS,
    jwtSecret: env.JWT_SECRET,
  });
  const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
    console.log(`API démarrée sur le port ${info.port}`);
  });

  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      console.log(`${signal} reçu, arrêt en cours`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    });
  }
}

main().catch((error: unknown) => {
  console.error(
    "Démarrage impossible :",
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
});
