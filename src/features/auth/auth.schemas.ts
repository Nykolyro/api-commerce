import { z } from "zod";
import { createBusinessSchema } from "../businesses/index.js";
import { emailSchema, passwordSchema } from "../users/index.js";

export const signupSchema = createBusinessSchema.extend({
  manager: z.strictObject({
    name: z.string().trim().min(1).max(100),
    email: emailSchema,
    password: passwordSchema,
  }),
});

// Pas de contrôle de format : la réponse doit être la même pour tout identifiant inconnu.
export const loginSchema = z.strictObject({
  email: z.string().trim().toLowerCase().max(254),
  password: z.string().min(1).max(128),
});

export const refreshSchema = z.strictObject({
  refreshToken: z.string().min(1).max(200),
});

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: passwordSchema,
});

export type SignupInput = z.infer<typeof signupSchema>;
