import type { Hono } from "hono";
import type { AppEnv } from "../core/types/hono-env.js";
import type { ModuleName } from "./business-types/index.js";
import type { BusinessCreatedHook } from "./businesses/index.js";

export interface Feature {
  /** Chemin sous `/api/v1/businesses/:businessId`, par exemple `/stocks`. */
  path: `/${string}`;
  /** Module requis ; absent si la feature est toujours active. */
  module?: ModuleName;
  router: Hono<AppEnv>;
  /** Crée les données par défaut de la feature lors de la création d'un commerce. */
  onBusinessCreated?: BusinessCreatedHook;
}
