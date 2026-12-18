import { createMiddleware } from "hono/factory";
import { AppError } from "../../../core/errors/app-error.js";
import { currentUser } from "../../access/index.js";

/**
 * Isolation multi-tenant : l'utilisateur n'accède qu'à son propre commerce.
 * Réponse 404, comme pour un commerce inexistant, pour ne pas révéler les autres.
 */
export const requireMember = createMiddleware(async (c, next) => {
  if (currentUser(c).businessId.toString() !== c.req.param("businessId")) {
    throw new AppError("BUSINESS_NOT_FOUND", "Commerce introuvable", 404);
  }
  await next();
});
