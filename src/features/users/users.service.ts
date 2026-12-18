import type { ClientSession, Types } from "mongoose";
import { isDuplicateKeyError } from "../../core/db/duplicate-key.js";
import { parseObjectId } from "../../core/db/object-id.js";
import { AppError } from "../../core/errors/app-error.js";
import { hashPassword, verifyPassword } from "../../core/security/password.js";
import { assertShopsExist } from "../shops/index.js";
import { User, type UserDocument } from "./user.model.js";
import type { CreateUserInput, UpdateUserInput } from "./users.schemas.js";

const userNotFound = () =>
  new AppError("NOT_FOUND", "Utilisateur introuvable", 404);
const emailTaken = () =>
  new AppError("EMAIL_TAKEN", "Cet email est déjà utilisé", 409);

async function saveOrConflict(user: UserDocument, session?: ClientSession) {
  try {
    await user.save({ session: session ?? null });
  } catch (error) {
    if (isDuplicateKeyError(error)) throw emailTaken();
    throw error;
  }
  return user;
}

export async function createUser(
  {
    password,
    ...input
  }: CreateUserInput & {
    businessId: Types.ObjectId;
    createdBy?: Types.ObjectId;
  },
  session?: ClientSession,
): Promise<UserDocument> {
  if (input.shopIds?.length)
    await assertShopsExist(input.businessId, input.shopIds, session);
  const user = new User({
    ...input,
    passwordHash: await hashPassword(password),
  });
  return saveOrConflict(user, session);
}

/** Utilisateur actif avec son hachage, pour la connexion. */
export const findUserForLogin = (email: string) =>
  User.findOne({ email, active: true }).select("+passwordHash +tokenVersion");

/** Utilisateur actif avec sa version de jetons ; `null` s'il n'existe pas ou a été désactivé. */
export async function getActiveUser(
  id: string | Types.ObjectId,
): Promise<UserDocument | null> {
  const _id = typeof id === "string" ? parseObjectId(id) : id;
  return _id
    ? User.findOne({ _id, active: true }).select("+tokenVersion")
    : null;
}

export async function getUser(
  businessId: Types.ObjectId,
  id: string,
): Promise<UserDocument> {
  const _id = parseObjectId(id);
  const user = _id && (await User.findOne({ _id, businessId }));
  if (!user) throw userNotFound();
  return user;
}

export async function updateUser(
  businessId: Types.ObjectId,
  id: string,
  input: UpdateUserInput,
): Promise<UserDocument> {
  const user = await getUser(businessId, id);
  if (input.shopIds?.length) await assertShopsExist(businessId, input.shopIds);

  const losesManager =
    user.role === "gerant" &&
    user.active &&
    ((input.role !== undefined && input.role !== "gerant") ||
      input.active === false);
  if (
    losesManager &&
    !(await User.exists({
      businessId,
      role: "gerant",
      active: true,
      _id: { $ne: user._id },
    }))
  ) {
    throw new AppError(
      "LAST_MANAGER",
      "Le commerce doit garder au moins un gérant actif",
      409,
    );
  }

  user.set(input);
  return saveOrConflict(user);
}

async function setPassword(
  userId: Types.ObjectId,
  password: string,
): Promise<UserDocument> {
  const user = await User.findByIdAndUpdate(
    userId,
    {
      $set: { passwordHash: await hashPassword(password) },
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: "after" },
  ).select("+tokenVersion");
  if (!user) throw userNotFound();
  return user;
}

/** Changement par l'utilisateur lui-même : tous ses jetons existants deviennent invalides. */
export async function changePassword(
  userId: Types.ObjectId,
  currentPassword: string,
  newPassword: string,
): Promise<UserDocument> {
  const user = await User.findOne({ _id: userId, active: true }).select(
    "+passwordHash",
  );
  if (!user || !(await verifyPassword(currentPassword, user.passwordHash))) {
    throw new AppError(
      "INVALID_PASSWORD",
      "Mot de passe actuel incorrect",
      400,
    );
  }
  return setPassword(userId, newPassword);
}

/** Réinitialisation par le gérant, par exemple après un oubli. */
export async function resetUserPassword(
  businessId: Types.ObjectId,
  id: string,
  password: string,
) {
  const user = await getUser(businessId, id);
  await setPassword(user._id, password);
}
