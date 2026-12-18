import { Hono, type Context, type MiddlewareHandler } from "hono";
import type { Model, Types } from "mongoose";
import type { z } from "zod";
import { parseObjectId } from "../db/object-id.js";
import { AppError } from "../errors/app-error.js";
import type { AppEnv } from "../types/hono-env.js";
import {
  paginated,
  paginationSchema,
  toSkip,
  type Pagination,
} from "./pagination.js";
import { validate } from "./validate.js";

// Les types génériques de Mongoose ne se composent pas entre modèles : le contrôle est fait par `assertOwned`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type OwnedModel = Model<any>;

/** Filtre supplémentaire selon l'utilisateur, par exemple ses boutiques ; `null` si aucun. */
type Scope = (c: Context) => Record<string, unknown> | null;

function assertOwned(model: OwnedModel) {
  if (!model.schema.path("businessId")) {
    throw new Error(`Le modèle ${model.modelName} n'a pas de businessId`);
  }
}

interface CrudOptions<Field extends string> {
  createSchema: z.ZodType<Record<string, unknown>>;
  updateSchema: z.ZodType<Record<string, unknown>>;
  sortableFields: readonly [Field, ...Field[]];
  defaultSort: Field | `-${NoInfer<Field>}`;
  /** `deactivate` passe `active` à false, pour conserver les documents référencés ailleurs. */
  onDelete: "delete" | "deactivate";
  /** Contrôles d'accès obligatoires, pour ne jamais exposer une ressource par oubli. */
  guards: { read: MiddlewareHandler; write: MiddlewareHandler };
  scope?: Scope;
}

/** Commerce courant. Échoue plutôt que de laisser passer une requête non filtrée. */
export function currentBusinessId(c: Context<AppEnv>): Types.ObjectId {
  const businessId = c.get("businessId");
  if (!businessId)
    throw new Error("businessId absent : loadBusiness n'a pas été exécuté");
  return businessId;
}

const withScope = (
  filter: Record<string, unknown>,
  scope: Record<string, unknown> | null,
) => (scope ? { ...filter, $and: [scope] } : filter);

export async function listOwned(
  model: OwnedModel,
  businessId: Types.ObjectId,
  query: Pagination & { sort: string },
  scope: Record<string, unknown> | null = null,
) {
  assertOwned(model);
  const filter = withScope({ businessId }, scope);
  const [data, total] = await Promise.all([
    // `_id` départage les valeurs égales, sinon un document peut apparaître sur deux pages.
    model
      .find(filter)
      .sort(`${query.sort} _id`)
      .skip(toSkip(query))
      .limit(query.limit),
    model.countDocuments(filter),
  ]);
  return paginated(data, total, query);
}

/** Routeur CRUD dont toutes les requêtes sont limitées au commerce courant. */
export function crud<const Field extends string>(
  model: OwnedModel,
  options: CrudOptions<Field>,
) {
  assertOwned(model);
  const { guards, scope = () => null } = options;
  const notFound = () =>
    new AppError("NOT_FOUND", "Ressource introuvable", 404);

  const ownedFilter = (c: Context<AppEnv>) => {
    const _id = parseObjectId(c.req.param("id"));
    if (!_id) throw notFound();
    return withScope({ _id, businessId: currentBusinessId(c) }, scope(c));
  };

  return new Hono<AppEnv>()
    .get(
      "/",
      guards.read,
      validate(
        "query",
        paginationSchema(options.sortableFields, options.defaultSort),
      ),
      async (c) =>
        c.json(
          await listOwned(
            model,
            currentBusinessId(c),
            c.req.valid("query"),
            scope(c),
          ),
        ),
    )
    .post(
      "/",
      guards.write,
      validate("json", options.createSchema),
      async (c) => {
        const document = await model.create({
          ...c.req.valid("json"),
          businessId: currentBusinessId(c),
        });
        return c.json(document, 201);
      },
    )
    .get("/:id", guards.read, async (c) => {
      const document = await model.findOne(ownedFilter(c));
      if (!document) throw notFound();
      return c.json(document);
    })
    .patch(
      "/:id",
      guards.write,
      validate("json", options.updateSchema),
      async (c) => {
        const document = await model.findOneAndUpdate(
          ownedFilter(c),
          { $set: c.req.valid("json") },
          { returnDocument: "after", runValidators: true },
        );
        if (!document) throw notFound();
        return c.json(document);
      },
    )
    .delete("/:id", guards.write, async (c) => {
      const filter = ownedFilter(c);
      const document =
        options.onDelete === "delete"
          ? await model.findOneAndDelete(filter)
          : await model.findOneAndUpdate(filter, { $set: { active: false } });
      if (!document) throw notFound();
      return c.body(null, 204);
    });
}
