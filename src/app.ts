import { Hono } from "hono";
import { cors } from "hono/cors";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { isDatabaseReady } from "./core/config/db.js";
import { errorHandler, notFoundHandler } from "./core/errors/error-handler.js";
import { logger } from "./core/http/logger.js";
import type { AppEnv } from "./core/types/hono-env.js";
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
  corsOrigins?: string[];
  features?: Feature[];
}

export function createApp({
  corsOrigins = [],
  features = registry,
}: AppOptions = {}) {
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

  app.route("/api/v1/business-types", businessTypesRoutes);
  app.route(
    "/api/v1/businesses",
    createBusinessesRoutes(businessCreatedHooks(features)),
  );

  // Phase 3 : ajouter authenticate avant loadBusiness, et protéger aussi les routes ci-dessus.
  for (const feature of features) {
    const base = `/api/v1/businesses/:businessId${feature.path}`;
    app.use(`${base}/*`, loadBusiness);
    if (feature.module) app.use(`${base}/*`, requireModule(feature.module));
    app.route(base, feature.router);
  }

  return app;
}
