import { randomBytes } from "node:crypto";
import { AppError } from "../../core/errors/app-error.js";
import { hashPassword, verifyPassword } from "../../core/security/password.js";
import {
  createBusiness,
  type BusinessCreatedHook,
} from "../businesses/index.js";
import {
  createUser,
  findUserForLogin,
  type UserDocument,
} from "../users/index.js";
import type { SignupInput } from "./auth.schemas.js";

// Comparé quand l'email est inconnu, pour que la réponse prenne le même temps.
const dummyHash = hashPassword(randomBytes(16).toString("hex"));

export async function checkCredentials(
  email: string,
  password: string,
): Promise<UserDocument> {
  const user = await findUserForLogin(email);
  const valid = await verifyPassword(
    password,
    user?.passwordHash ?? (await dummyHash),
  );
  if (!user || !valid) {
    throw new AppError(
      "INVALID_CREDENTIALS",
      "Email ou mot de passe incorrect",
      401,
    );
  }
  return user;
}

/** Crée le commerce et son gérant dans la même transaction. */
export async function signup(
  { manager, ...businessInput }: SignupInput,
  hooks: BusinessCreatedHook[],
) {
  let user: UserDocument | undefined;
  const createManager: BusinessCreatedHook = async (business, session) => {
    user = await createUser(
      { ...manager, role: "gerant", businessId: business._id },
      session,
    );
  };

  const business = await createBusiness(businessInput, [
    createManager,
    ...hooks,
  ]);
  if (!user) throw new Error("gérant non créé");
  return { business, user };
}
