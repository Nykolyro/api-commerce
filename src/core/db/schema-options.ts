import type { ToObjectOptions } from "mongoose";

/** Options communes à toutes les collections : dates automatiques, `id` au lieu de `_id` dans le JSON. */
export const baseSchemaOptions: {
  timestamps: true;
  toJSON: ToObjectOptions;
} = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    versionKey: false,
    transform: (_doc: unknown, json: Record<string, unknown>) => {
      delete json._id;
      return json;
    },
  },
};
