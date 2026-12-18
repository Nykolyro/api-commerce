import { model, Schema } from "mongoose";

const refreshTokenSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    /** Empreinte SHA-256 : le jeton lui-même n'est jamais stocké. */
    tokenHash: { type: String, required: true, unique: true },
    /** Jetons issus d'une même connexion, révoqués ensemble en cas de réutilisation. */
    family: { type: String, required: true, index: true },
    tokenVersion: { type: Number, required: true },
    // MongoDB supprime le document à cette date (index TTL).
    expiresAt: { type: Date, required: true, expires: 0 },
    revokedAt: Date,
  },
  { timestamps: true, collection: "refreshTokens" },
);

export const RefreshToken = model("RefreshToken", refreshTokenSchema);
