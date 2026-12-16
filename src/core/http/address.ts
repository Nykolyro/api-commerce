import { z } from "zod";

export const addressSchema = z.strictObject({
  street: z.string().trim().min(1).max(200),
  postalCode: z.string().trim().min(1).max(20),
  city: z.string().trim().min(1).max(100),
  country: z
    .string()
    .regex(/^[A-Z]{2}$/, "code pays ISO à 2 lettres attendu")
    .default("FR"),
});

/** Définition Mongoose correspondante, à embarquer dans un schéma. */
export const addressDefinition = {
  street: String,
  postalCode: String,
  city: String,
  country: String,
};
