import { z } from "zod";
import { addressSchema } from "../../core/http/address.js";
import { BUSINESS_TYPES, MODULES } from "../business-types/index.js";

const prefix = z
  .string()
  .regex(/^[A-Z0-9]{1,5}$/, "1 à 5 lettres majuscules ou chiffres");

// Pas de valeur par défaut ici : en modification, elle écraserait la valeur enregistrée.
const editableFields = z.strictObject({
  name: z.string().trim().min(1).max(100),
  siret: z
    .string()
    .regex(/^\d{14}$/, "14 chiffres attendus")
    .optional(),
  address: addressSchema.optional(),
  contact: z
    .strictObject({
      phone: z.string().trim().min(1).max(30),
      email: z.email().max(254),
    })
    .partial()
    .optional(),
  settings: z
    .strictObject({
      defaultVatRate: z.number().int().min(0).max(10_000),
      quotePrefix: prefix,
      invoicePrefix: prefix,
      creditNotePrefix: prefix,
    })
    .partial()
    .optional(),
});

export const createBusinessSchema = editableFields.extend({
  type: z.enum(BUSINESS_TYPES),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/, "code devise ISO à 3 lettres attendu")
    .optional(),
});

export const updateBusinessSchema = editableFields.partial();

/** Exemple : `{ "devis": true, "stock": false }`. Les modules absents ne changent pas. */
export const updateModulesSchema = z.partialRecord(
  z.enum(MODULES),
  z.boolean(),
);

export type CreateBusinessInput = z.infer<typeof createBusinessSchema>;
export type UpdateBusinessInput = z.infer<typeof updateBusinessSchema>;
export type UpdateModulesInput = z.infer<typeof updateModulesSchema>;
