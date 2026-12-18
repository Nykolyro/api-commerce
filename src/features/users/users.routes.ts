import { Hono } from "hono";
import { currentBusinessId, listOwned } from "../../core/http/crud.js";
import { paginationSchema } from "../../core/http/pagination.js";
import { validate } from "../../core/http/validate.js";
import type { AppEnv } from "../../core/types/hono-env.js";
import { currentUser, requirePermission } from "../access/index.js";
import { User } from "./user.model.js";
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
} from "./users.schemas.js";
import {
  createUser,
  getUser,
  resetUserPassword,
  updateUser,
} from "./users.service.js";

export const usersRoutes = new Hono<AppEnv>()
  .use(requirePermission("users:manage"))
  .get(
    "/",
    validate("query", paginationSchema(["name", "email", "createdAt"], "name")),
    async (c) =>
      c.json(await listOwned(User, currentBusinessId(c), c.req.valid("query"))),
  )
  .post("/", validate("json", createUserSchema), async (c) => {
    const user = await createUser({
      ...c.req.valid("json"),
      businessId: currentBusinessId(c),
      createdBy: currentUser(c).id,
    });
    return c.json(user, 201);
  })
  .get("/:id", async (c) =>
    c.json(await getUser(currentBusinessId(c), c.req.param("id"))),
  )
  .patch("/:id", validate("json", updateUserSchema), async (c) =>
    c.json(
      await updateUser(
        currentBusinessId(c),
        c.req.param("id"),
        c.req.valid("json"),
      ),
    ),
  )
  // Désactivation : l'utilisateur reste lié aux opérations qu'il a enregistrées.
  .delete("/:id", async (c) => {
    await updateUser(currentBusinessId(c), c.req.param("id"), {
      active: false,
    });
    return c.body(null, 204);
  })
  .post("/:id/password", validate("json", resetPasswordSchema), async (c) => {
    await resetUserPassword(
      currentBusinessId(c),
      c.req.param("id"),
      c.req.valid("json").password,
    );
    return c.body(null, 204);
  });
