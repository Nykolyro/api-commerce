import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import type { Types } from "mongoose";
import { AppError } from "../../core/errors/app-error.js";
import type { AppEnv } from "../../core/types/hono-env.js";
import { hasPermission, type Permission, type Role } from "./roles.js";

export interface AuthUser {
  id: Types.ObjectId;
  businessId: Types.ObjectId;
  role: Role;
  shopIds: Types.ObjectId[];
}

export interface AccessEnv {
  Variables: AppEnv["Variables"] & { user: AuthUser };
}

/** Utilisateur connecté. Échoue si `authenticate` n'a pas été exécuté. */
export function currentUser(c: Context): AuthUser {
  const user = c.get("user") as AuthUser | undefined;
  if (!user)
    throw new Error("utilisateur absent : authenticate n'a pas été exécuté");
  return user;
}

/** Répond 403 si le rôle de l'utilisateur n'a pas la permission. */
export const requirePermission = (permission: Permission) =>
  createMiddleware(async (c, next) => {
    if (!hasPermission(currentUser(c).role, permission)) {
      throw new AppError(
        "FORBIDDEN",
        "Action non autorisée pour votre rôle",
        403,
      );
    }
    await next();
  });

/** Boutiques accessibles : un employé est limité aux siennes ; `null` = toutes. */
export const allowedShopIds = (user: AuthUser): Types.ObjectId[] | null =>
  user.role === "employe" ? user.shopIds : null;
