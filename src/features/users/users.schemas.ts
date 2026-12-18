import { z } from "zod";
import { objectIdSchema } from "../../core/http/object-id-schema.js";
import { ROLES } from "../access/index.js";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(254));

export const passwordSchema = z
  .string()
  .min(12, "12 caractères minimum")
  .max(128);

const nameSchema = z.string().trim().min(1).max(100);

const shopIdsSchema = z
  .array(objectIdSchema)
  .max(100)
  .transform((ids) => [...new Set(ids.map((id) => id.toLowerCase()))]);

export const createUserSchema = z.strictObject({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  role: z.enum(ROLES),
  shopIds: shopIdsSchema.optional(),
});

export const updateUserSchema = z
  .strictObject({
    name: nameSchema,
    email: emailSchema,
    role: z.enum(ROLES),
    shopIds: shopIdsSchema,
    active: z.boolean(),
  })
  .partial();

export const resetPasswordSchema = z.strictObject({ password: passwordSchema });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
