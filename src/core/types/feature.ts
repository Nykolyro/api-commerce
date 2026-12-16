import type { Hono } from "hono";
import type { AppEnv } from "./hono-env.js";

export interface Feature {
  /** Chemin sous `/api/v1/businesses/:businessId`, par exemple `/stocks`. */
  path: `/${string}`;
  /** Module requis ; absent si la feature est toujours active. */
  module?: string;
  router: Hono<AppEnv>;
}
