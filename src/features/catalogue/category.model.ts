import { model, Schema } from "mongoose";
import { baseSchemaOptions } from "../../core/db/schema-options.js";

const categorySchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
      immutable: true,
    },
    name: { type: String, required: true },
  },
  baseSchemaOptions,
);

export const Category = model("Category", categorySchema);
