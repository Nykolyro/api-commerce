import type { ToObjectOptions } from "mongoose";

/**
 * Options communes à toutes les collections : dates automatiques, `id` au lieu de `_id` dans le JSON.
 * Les champs `hidden` ne sortent jamais dans une réponse, même s'ils ont été chargés.
 */
export function schemaOptions({ hidden = [] }: { hidden?: string[] } = {}): {
  timestamps: true;
  toJSON: ToObjectOptions;
} {
  return {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc: unknown, json: Record<string, unknown>) => {
        delete json._id;
        for (const field of hidden) delete json[field];
        return json;
      },
    },
  };
}

export const baseSchemaOptions = schemaOptions();
