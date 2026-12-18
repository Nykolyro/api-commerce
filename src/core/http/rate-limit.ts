import { getConnInfo } from "@hono/node-server/conninfo";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { AppError } from "../errors/app-error.js";

function clientIp(c: Context): string {
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    // Requêtes sans connexion réseau, par exemple app.request() dans les tests.
    return "unknown";
  }
}

/**
 * Limite le nombre de requêtes par adresse IP sur une fenêtre de temps.
 * Compteurs en mémoire : valable pour une seule instance de l'API.
 */
export function rateLimit({
  limit,
  windowMs,
}: {
  limit: number;
  windowMs: number;
}) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return createMiddleware(async (c, next) => {
    const now = Date.now();
    if (hits.size > 10_000) {
      for (const [key, entry] of hits)
        if (entry.resetAt <= now) hits.delete(key);
    }

    const key = clientIp(c);
    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    if (entry.count > limit) {
      c.header("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      throw new AppError(
        "TOO_MANY_REQUESTS",
        "Trop de tentatives, réessayez plus tard",
        429,
      );
    }
    await next();
  });
}
