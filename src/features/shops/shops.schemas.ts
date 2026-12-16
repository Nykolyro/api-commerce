import { z } from "zod";
import { addressSchema } from "../../core/http/address.js";

const time = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "heure attendue au format HH:MM");

const openingHoursSchema = z
  .array(
    z
      .strictObject({
        day: z.number().int().min(1).max(7),
        opens: time,
        closes: time,
      })
      .refine(
        ({ opens, closes }) => opens < closes,
        "la fermeture doit suivre l'ouverture",
      ),
  )
  .max(28)
  .refine(
    (slots) =>
      slots.every((a, i) =>
        slots
          .slice(i + 1)
          .every(
            (b) =>
              a.day !== b.day || a.closes <= b.opens || b.closes <= a.opens,
          ),
      ),
    "deux plages du même jour se chevauchent",
  );

export const createShopSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  address: addressSchema.optional(),
  openingHours: openingHoursSchema.optional(),
  active: z.boolean().optional(),
});

export const updateShopSchema = createShopSchema.partial();
