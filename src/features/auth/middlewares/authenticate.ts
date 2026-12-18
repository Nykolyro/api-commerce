import { createMiddleware } from "hono/factory";
import { AppError } from "../../../core/errors/app-error.js";
import type { AccessEnv } from "../../access/index.js";
import { getActiveUser } from "../../users/index.js";
import type { TokenService } from "../tokens.service.js";

const unauthenticated = (message: string) =>
  new AppError("UNAUTHENTICATED", message, 401);

/**
 * Vérifie le jeton `Authorization: Bearer …` et place l'utilisateur dans le contexte.
 * L'utilisateur est relu en base : un compte désactivé ou un rôle modifié prend effet immédiatement.
 */
export const createAuthenticate = (tokens: TokenService) =>
  createMiddleware<AccessEnv>(async (c, next) => {
    const token = /^Bearer (\S+)$/i.exec(
      c.req.header("Authorization") ?? "",
    )?.[1];
    if (!token) throw unauthenticated("Jeton d'accès manquant");

    const claims = await tokens.verifyAccessToken(token);
    const user = claims && (await getActiveUser(claims.userId));
    if (!claims || !user || user.tokenVersion !== claims.tokenVersion) {
      throw unauthenticated("Jeton d'accès invalide ou expiré");
    }

    c.set("user", {
      id: user._id,
      businessId: user.businessId,
      role: user.role,
      shopIds: user.shopIds,
    });
    await next();
  });
