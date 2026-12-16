import { model, Schema } from "mongoose";
import { baseSchemaOptions } from "../../core/db/schema-options.js";
import { addressDefinition } from "../../core/http/address.js";
import { BUSINESS_TYPES, MODULES } from "../business-types/index.js";

const businessSchema = new Schema(
  {
    name: { type: String, required: true },
    type: {
      type: String,
      enum: BUSINESS_TYPES,
      required: true,
      immutable: true,
    },
    modules: {
      type: [{ type: String, enum: MODULES, required: true }],
      required: true,
    },
    siret: String,
    address: addressDefinition,
    contact: { phone: String, email: String },
    currency: { type: String, default: "EUR", immutable: true },
    settings: {
      /** En centièmes de pour cent : 2000 = 20 %. */
      defaultVatRate: { type: Number, required: true },
      quotePrefix: { type: String, default: "D" },
      invoicePrefix: { type: String, default: "F" },
      creditNotePrefix: { type: String, default: "A" },
    },
  },
  baseSchemaOptions,
);

export const Business = model("Business", businessSchema);

export type BusinessDocument = InstanceType<typeof Business>;
