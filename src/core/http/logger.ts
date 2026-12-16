import { createMiddleware } from "hono/factory";
import type { AppEnv } from "../types/hono-env.js";

export const logger = createMiddleware<AppEnv>(async (c, next) => {
  const start = performance.now();
  await next();

  // Le chemin est journalisé sans la query string, qui peut contenir des données personnelles.
  console.log(
    JSON.stringify({
      time: new Date().toISOString(),
      requestId: c.get("requestId"),
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Math.round(performance.now() - start),
    }),
  );
});
