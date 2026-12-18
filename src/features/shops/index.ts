import { crud } from "../../core/http/crud.js";
import {
  allowedShopIds,
  currentUser,
  requirePermission,
} from "../access/index.js";
import type { Feature } from "../feature.js";
import { Shop } from "./shop.model.js";
import { createShopSchema, updateShopSchema } from "./shops.schemas.js";

export const shopsFeature: Feature = {
  path: "/shops",
  router: crud(Shop, {
    createSchema: createShopSchema,
    updateSchema: updateShopSchema,
    sortableFields: ["name", "createdAt"],
    defaultSort: "name",
    onDelete: "deactivate",
    guards: {
      read: requirePermission("shops:read"),
      write: requirePermission("business:manage"),
    },
    // Un employé ne voit que les boutiques auxquelles il est rattaché.
    scope: (c) => {
      const shopIds = allowedShopIds(currentUser(c));
      return shopIds ? { _id: { $in: shopIds } } : null;
    },
  }),
};

export { assertShopsExist } from "./shops.service.js";
