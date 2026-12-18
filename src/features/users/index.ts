import type { Feature } from "../feature.js";
import { usersRoutes } from "./users.routes.js";

export const usersFeature: Feature = { path: "/users", router: usersRoutes };

export type { UserDocument } from "./user.model.js";
export { emailSchema, passwordSchema } from "./users.schemas.js";
export {
  changePassword,
  createUser,
  findUserForLogin,
  getActiveUser,
} from "./users.service.js";
