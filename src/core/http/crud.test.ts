import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { model, Schema } from "mongoose";
import { expect, test } from "vitest";
import { z } from "zod";
import { errorHandler } from "../errors/error-handler.js";
import type { AppEnv } from "../types/hono-env.js";
import { crud } from "./crud.js";

const allow = createMiddleware(async (_c, next) => next());

const options = {
  guards: { read: allow, write: allow },
  createSchema: z.strictObject({}),
  updateSchema: z.strictObject({}),
  sortableFields: ["name"],
  defaultSort: "name",
  onDelete: "delete",
} as const;

test("refuse un modèle sans businessId", () => {
  const Orphan = model("CrudOrphan", new Schema({ name: String }));
  expect(() => crud(Orphan, options)).toThrow("businessId");
});

test("échoue sans interroger la base si loadBusiness n'a pas été exécuté", async () => {
  const Owned = model(
    "CrudOwned",
    new Schema({ businessId: Schema.Types.ObjectId, name: String }),
  );
  const app = new Hono<AppEnv>().route("/", crud(Owned, options));
  app.onError(errorHandler);

  expect((await app.request("/")).status).toBe(500);
});
