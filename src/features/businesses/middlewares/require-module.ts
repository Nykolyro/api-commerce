import { createMiddleware } from "hono/factory";
import { AppError } from "../../../core/errors/app-error.js";
import type { ModuleName } from "../../business-types/index.js";
import type { BusinessEnv } from "./load-business.js";

/** Répond 403 si le module n'est pas activé. À placer après `loadBusiness`. */
export const requireModule = (module: ModuleName) =>
  createMiddleware<BusinessEnv>(async (c, next) => {
    if (!c.get("business").modules.includes(module)) {
      throw new AppError(
        "MODULE_DISABLED",
        `Le module « ${module} » n'est pas activé`,
        403,
      );
    }
    await next();
  });
