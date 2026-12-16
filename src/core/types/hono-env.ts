import type { RequestIdVariables } from "hono/request-id";

/** Variables disponibles dans le contexte Hono de toutes les routes. */
export interface AppEnv {
  Variables: RequestIdVariables;
}
