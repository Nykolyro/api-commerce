import { zValidator } from "@hono/zod-validator";
import type { ValidationTargets } from "hono";
import { z } from "zod";
import { AppError } from "../errors/app-error.js";

/** Valide une partie de la requête et répond 400 au format d'erreur commun. */
export const validate = <
  Target extends keyof ValidationTargets,
  Schema extends z.ZodType,
>(
  target: Target,
  schema: Schema,
) =>
  zValidator(target, schema, (result) => {
    if (!result.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        z.prettifyError(result.error),
        400,
      );
    }
  });
