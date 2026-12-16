import { createMiddleware } from "hono/factory";
import { parseObjectId } from "../../../core/db/object-id.js";
import { AppError } from "../../../core/errors/app-error.js";
import type { AppEnv } from "../../../core/types/hono-env.js";
import type { BusinessDocument } from "../business.model.js";
import { getBusiness } from "../businesses.service.js";

export interface BusinessEnv {
  Variables: AppEnv["Variables"] & { business: BusinessDocument };
}

/** Charge le commerce de `:businessId` dans le contexte, ou répond 404. */
export const loadBusiness = createMiddleware<BusinessEnv>(async (c, next) => {
  const id = parseObjectId(c.req.param("businessId"));
  if (!id)
    throw new AppError("BUSINESS_NOT_FOUND", "Commerce introuvable", 404);

  const business = await getBusiness(id);
  c.set("business", business);
  c.set("businessId", business._id);
  await next();
});
