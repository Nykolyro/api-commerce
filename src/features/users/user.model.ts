import { model, Schema } from "mongoose";
import { schemaOptions } from "../../core/db/schema-options.js";
import { ROLES } from "../access/index.js";

const userSchema = new Schema(
  {
    businessId: {
      type: Schema.Types.ObjectId,
      ref: "Business",
      required: true,
      index: true,
      immutable: true,
    },
    name: { type: String, required: true },
    // Unique sur toute la plateforme : la connexion se fait par email, sans préciser le commerce.
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    /** Incrémenté à chaque changement de mot de passe : invalide tous les jetons existants. */
    tokenVersion: { type: Number, default: 0, select: false },
    role: { type: String, enum: ROLES, required: true },
    shopIds: [{ type: Schema.Types.ObjectId, ref: "Shop" }],
    active: { type: Boolean, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User", immutable: true },
  },
  schemaOptions({ hidden: ["passwordHash", "tokenVersion"] }),
);

export const User = model("User", userSchema);

export type UserDocument = InstanceType<typeof User>;
