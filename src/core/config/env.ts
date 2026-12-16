import { config } from "dotenv";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  MONGO_URI: z
    .string()
    .regex(
      /^mongodb(\+srv)?:\/\//,
      "doit commencer par mongodb:// ou mongodb+srv://",
    ),
  JWT_SECRET: z.string().min(32, "doit contenir au moins 32 caractères"),
  CORS_ORIGINS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean),
    ),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    // On n'affiche que les noms et les règles, jamais les valeurs.
    throw new Error(
      `Variables d'environnement invalides :\n${z.prettifyError(result.error)}`,
    );
  }
  return result.data;
}

export function loadEnv(): Env {
  config({ quiet: true });
  return parseEnv(process.env);
}
