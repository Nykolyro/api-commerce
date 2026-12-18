import { Hono, type MiddlewareHandler } from "hono";
import { validate } from "../../core/http/validate.js";
import { currentUser, type AccessEnv } from "../access/index.js";
import type { BusinessCreatedHook } from "../businesses/index.js";
import { changePassword, getActiveUser } from "../users/index.js";
import {
  changePasswordSchema,
  loginSchema,
  refreshSchema,
  signupSchema,
} from "./auth.schemas.js";
import { checkCredentials, signup } from "./auth.service.js";
import type { TokenService } from "./tokens.service.js";

interface AuthRoutesOptions {
  tokens: TokenService;
  authenticate: MiddlewareHandler<AccessEnv>;
  loginLimit: MiddlewareHandler;
}

export const createAuthRoutes = ({
  tokens,
  authenticate,
  loginLimit,
}: AuthRoutesOptions) =>
  new Hono<AccessEnv>()
    .post("/login", loginLimit, validate("json", loginSchema), async (c) => {
      const { email, password } = c.req.valid("json");
      const user = await checkCredentials(email, password);
      return c.json({ user, ...(await tokens.issueSession(user)) });
    })
    .post("/refresh", validate("json", refreshSchema), async (c) => {
      const { user, session } = await tokens.rotate(
        c.req.valid("json").refreshToken,
      );
      return c.json({ user, ...session });
    })
    .post("/logout", validate("json", refreshSchema), async (c) => {
      await tokens.revoke(c.req.valid("json").refreshToken);
      return c.body(null, 204);
    })
    .get("/me", authenticate, async (c) =>
      c.json(await getActiveUser(currentUser(c).id)),
    )
    // Renvoie une nouvelle session : les autres appareils sont déconnectés, pas celui-ci.
    .post(
      "/password",
      authenticate,
      validate("json", changePasswordSchema),
      async (c) => {
        const { currentPassword, newPassword } = c.req.valid("json");
        const user = await changePassword(
          currentUser(c).id,
          currentPassword,
          newPassword,
        );
        return c.json({ user, ...(await tokens.issueSession(user)) });
      },
    );

interface SignupRoutesOptions {
  tokens: TokenService;
  hooks: BusinessCreatedHook[];
  signupLimit: MiddlewareHandler;
}

/** Inscription libre : `POST /businesses` crée le commerce, son gérant, et ouvre sa session. */
export const createSignupRoutes = ({
  tokens,
  hooks,
  signupLimit,
}: SignupRoutesOptions) =>
  new Hono().post(
    "/",
    signupLimit,
    validate("json", signupSchema),
    async (c) => {
      const { business, user } = await signup(c.req.valid("json"), hooks);
      return c.json(
        { business, user, ...(await tokens.issueSession(user)) },
        201,
      );
    },
  );
