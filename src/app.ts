import { Hono } from "hono";
import { cors } from "hono/cors";
import { requestId } from "hono/request-id";
import { secureHeaders } from "hono/secure-headers";
import { isDatabaseReady } from "./core/config/db.js";
import { errorHandler, notFoundHandler } from "./core/errors/error-handler.js";
import { logger } from "./core/http/logger.js";
import type { Feature } from "./core/types/feature.js";
import type { AppEnv } from "./core/types/hono-env.js";
import { features as registry } from "./features/index.js";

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

  // Phases 2 et 3 : brancher ici authenticate, loadBusiness et requireModule(feature.module).
  for (const feature of features) {
    app.route(`/api/v1/businesses/:businessId${feature.path}`, feature.router);
  }

  return app;
}
