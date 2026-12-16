import { Hono } from "hono";
import type { AppEnv } from "../../core/types/hono-env.js";
import { BUSINESS_TYPES, getPreset } from "./presets.js";

export const businessTypesRoutes = new Hono<AppEnv>().get("/", (c) =>
  c.json({
    data: BUSINESS_TYPES.map((type) => ({ type, ...getPreset(type) })),
  }),
);
