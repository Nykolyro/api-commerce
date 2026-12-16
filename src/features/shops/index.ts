import { crud } from "../../core/http/crud.js";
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
  }),
};
