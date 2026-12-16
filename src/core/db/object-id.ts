import { Types } from "mongoose";

/** Convertit un identifiant d'URL ; `null` s'il est mal formé. */
export const parseObjectId = (
  value: string | undefined,
): Types.ObjectId | null =>
  value && /^[a-f\d]{24}$/i.test(value) ? new Types.ObjectId(value) : null;
