import type { RequestIdVariables } from "hono/request-id";
import type { Types } from "mongoose";

/** Variables disponibles dans le contexte Hono de toutes les routes. */
export interface AppEnv {
  Variables: RequestIdVariables & {
    /** Commerce courant, défini par `loadBusiness`. Toute requête en base doit filtrer dessus. */
    businessId: Types.ObjectId;
  };
}
