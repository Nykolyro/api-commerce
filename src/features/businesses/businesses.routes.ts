import { Hono } from "hono";
import { validate } from "../../core/http/validate.js";
import {
  createBusinessSchema,
  updateBusinessSchema,
  updateModulesSchema,
} from "./businesses.schemas.js";
import {
  createBusiness,
  updateBusiness,
  updateModules,
  type BusinessCreatedHook,
} from "./businesses.service.js";
import { loadBusiness, type BusinessEnv } from "./middlewares/load-business.js";

export const createBusinessesRoutes = (hooks: BusinessCreatedHook[]) =>
  new Hono<BusinessEnv>()
    .post("/", validate("json", createBusinessSchema), async (c) =>
      c.json(await createBusiness(c.req.valid("json"), hooks), 201),
    )
    .get("/:businessId", loadBusiness, (c) => c.json(c.get("business")))
    .patch(
      "/:businessId",
      loadBusiness,
      validate("json", updateBusinessSchema),
      async (c) =>
        c.json(await updateBusiness(c.get("businessId"), c.req.valid("json"))),
    )
    .patch(
      "/:businessId/modules",
      loadBusiness,
      validate("json", updateModulesSchema),
      async (c) =>
        c.json(await updateModules(c.get("businessId"), c.req.valid("json"))),
    );
