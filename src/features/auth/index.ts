import { createMiddleware } from "hono/factory";
import { rateLimit } from "../../core/http/rate-limit.js";
import type { BusinessCreatedHook } from "../businesses/index.js";
import { createAuthRoutes, createSignupRoutes } from "./auth.routes.js";
import { createAuthenticate } from "./middlewares/authenticate.js";
import { requireMember } from "./middlewares/require-member.js";
import { createTokenService } from "./tokens.service.js";

interface AuthOptions {
  jwtSecret: string;
  hooks: BusinessCreatedHook[];
  /** Désactivable dans les tests, où toutes les requêtes ont la même « adresse IP ». */
  rateLimit: boolean;
}

const noLimit = createMiddleware(async (_c, next) => next());

export function createAuth({
  jwtSecret,
  hooks,
  rateLimit: limited,
}: AuthOptions) {
  const tokens = createTokenService(jwtSecret);
  const authenticate = createAuthenticate(tokens);
  const loginLimit = limited
    ? rateLimit({ limit: 10, windowMs: 15 * 60 * 1000 })
    : noLimit;
  const signupLimit = limited
    ? rateLimit({ limit: 10, windowMs: 60 * 60 * 1000 })
    : noLimit;

  return {
    authenticate,
    requireMember,
    authRoutes: createAuthRoutes({ tokens, authenticate, loginLimit }),
    signupRoutes: createSignupRoutes({ tokens, hooks, signupLimit }),
  };
}

export { signup } from "./auth.service.js";
