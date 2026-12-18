import { Hono } from "hono";
import { cors } from "hono/cors";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { isDatabaseReady } from "./core/config/db.js";
import { errorHandler, notFoundHandler } from "./core/errors/error-handler.js";
import { logger } from "./core/http/logger.js";
import type { AppEnv } from "./core/types/hono-env.js";
import { requirePermission } from "./features/access/index.js";
import { createAuth } from "./features/auth/index.js";
import { businessTypesRoutes } from "./features/business-types/index.js";
import {
  createBusinessesRoutes,
  loadBusiness,
  requireModule,
} from "./features/businesses/index.js";
import type { Feature } from "./features/feature.js";
import {
  businessCreatedHooks,
  features as registry,
} from "./features/index.js";

interface AppOptions {
  jwtSecret: string;
  corsOrigins?: string[];
  features?: Feature[];
  rateLimit?: boolean;
}

export function createApp({
  jwtSecret,
  corsOrigins = [],
  features = registry,
  rateLimit = true,
}: AppOptions) {
  const app = new Hono<AppEnv>();

  app.use(requestId(), logger, secureHeaders(), cors({ origin: corsOrigins }));
  app.onError(errorHandler);
  app.notFound(notFoundHandler);

  app.get("/health", async (c) => {
    const ready = await isDatabaseReady();
    return c.json(
      { status: ready ? "ok" : "unavailable", database: ready ? "up" : "down" },
      ready ? 200 : 503,
    );
  });

  const auth = createAuth({
    jwtSecret,
    hooks: businessCreatedHooks(features),
    rateLimit,
  });

  // Routes publiques : métiers, connexion, inscription.
  app.route("/api/v1/business-types", businessTypesRoutes);
  app.route("/api/v1/auth", auth.authRoutes);
  app.route("/api/v1/businesses", auth.signupRoutes);

  // Tout ce qui concerne un commerce exige un utilisateur connecté, membre de ce commerce.
  app.use(
    "/api/v1/businesses/:businessId/*",
    auth.authenticate,
    auth.requireMember,
  );
  app.route(
    "/api/v1/businesses",
    createBusinessesRoutes({ manage: requirePermission("business:manage") }),
  );

  for (const feature of features) {
    const base = `/api/v1/businesses/:businessId${feature.path}`;
    app.use(`${base}/*`, loadBusiness);
    if (feature.module) app.use(`${base}/*`, requireModule(feature.module));
    app.route(base, feature.router);
  }

  return app;
}
