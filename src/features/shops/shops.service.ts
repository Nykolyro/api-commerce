import type { ClientSession, Types } from "mongoose";
import { AppError } from "../../core/errors/app-error.js";
import { Shop } from "./shop.model.js";

/** Vérifie que toutes les boutiques existent et appartiennent au commerce. */
export async function assertShopsExist(
  businessId: Types.ObjectId,
  shopIds: string[],
  session?: ClientSession,
): Promise<void> {
  const unique = [...new Set(shopIds)];
  const count = await Shop.countDocuments({
    businessId,
    _id: { $in: unique },
  }).session(session ?? null);
  if (count !== unique.length) {
    throw new AppError(
      "SHOP_NOT_FOUND",
      "Une ou plusieurs boutiques n'existent pas dans ce commerce",
      422,
    );
  }
}
