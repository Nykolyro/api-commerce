import { Hono, type MiddlewareHandler } from "hono";
import { validate } from "../../core/http/validate.js";
import {
  updateBusinessSchema,
  updateModulesSchema,
} from "./businesses.schemas.js";
import { updateBusiness, updateModules } from "./businesses.service.js";
import { loadBusiness, type BusinessEnv } from "./middlewares/load-business.js";

/**
 * La création passe par l'inscription (feature auth), qui crée aussi le gérant.
 * `manage` contrôle l'accès aux modifications ; il est fourni par l'application.
 */
export const createBusinessesRoutes = ({
  manage,
}: {
  manage: MiddlewareHandler;
}) =>
  new Hono<BusinessEnv>()
    .get("/:businessId", loadBusiness, (c) => c.json(c.get("business")))
    .patch(
      "/:businessId",
      manage,
      loadBusiness,
      validate("json", updateBusinessSchema),
      async (c) =>
        c.json(await updateBusiness(c.get("businessId"), c.req.valid("json"))),
    )
    .patch(
      "/:businessId/modules",
      manage,
      loadBusiness,
      validate("json", updateModulesSchema),
      async (c) =>
        c.json(await updateModules(c.get("businessId"), c.req.valid("json"))),
    );
