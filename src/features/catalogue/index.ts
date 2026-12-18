import { Hono } from "hono";
import { currentBusinessId, listOwned } from "../../core/http/crud.js";
import { paginationSchema } from "../../core/http/pagination.js";
import { validate } from "../../core/http/validate.js";
import type { AppEnv } from "../../core/types/hono-env.js";
import { requirePermission } from "../access/index.js";
import { getPreset } from "../business-types/index.js";
import type { Feature } from "../feature.js";
import { Category } from "./category.model.js";

// Lecture seule pour l'instant : la gestion des catégories arrive en phase 4.
export const categoriesFeature: Feature = {
  path: "/categories",
  module: "catalogue",
  router: new Hono<AppEnv>().get(
    "/",
    requirePermission("catalogue:read"),
    validate("query", paginationSchema(["name"], "name")),
    async (c) =>
      c.json(
        await listOwned(Category, currentBusinessId(c), c.req.valid("query")),
      ),
  ),
  onBusinessCreated: async (business, session) => {
    const names = getPreset(business.type).defaultCategories;
    await Category.insertMany(
      names.map((name) => ({ businessId: business._id, name })),
      { session },
    );
  },
};
