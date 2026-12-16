import { model, Schema } from "mongoose";
import { baseSchemaOptions } from "../../core/db/schema-options.js";
import { addressDefinition } from "../../core/http/address.js";

const shopSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
      immutable: true,
    },
    name: { type: String, required: true },
    address: addressDefinition,
    /** Jour ISO : 1 = lundi, 7 = dimanche. Plusieurs plages possibles par jour. */
    openingHours: [{ _id: false, day: Number, opens: String, closes: String }],
    active: { type: Boolean, default: true },
  },
  baseSchemaOptions,
);

export const Shop = model("Shop", shopSchema);
