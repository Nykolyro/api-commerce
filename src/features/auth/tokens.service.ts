import { createHash, randomBytes, randomUUID } from "node:crypto";
import { sign, verify } from "hono/jwt";
import { AppError } from "../../core/errors/app-error.js";
import { getActiveUser, type UserDocument } from "../users/index.js";
import { RefreshToken } from "./refresh-token.model.js";

const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;
const REFRESH_TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;

const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const invalidRefreshToken = () =>
  new AppError(
    "INVALID_REFRESH_TOKEN",
    "Session expirée, reconnectez-vous",
    401,
  );

const revokeFamily = (family: string) =>
  RefreshToken.updateMany(
    { family, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );

export type TokenService = ReturnType<typeof createTokenService>;

export function createTokenService(secret: string) {
  /** Jeton d'accès JWT de courte durée + jeton de renouvellement opaque. */
  async function issueSession(
    user: UserDocument,
    family: string = randomUUID(),
  ) {
    const now = Math.floor(Date.now() / 1000);
    const accessToken = await sign(
      {
        sub: user.id,
        ver: user.tokenVersion,
        iat: now,
        exp: now + ACCESS_TOKEN_TTL_SECONDS,
      },
      secret,
      "HS256",
    );

    const refreshToken = randomBytes(32).toString("base64url");
    await RefreshToken.create({
      userId: user._id,
      tokenHash: hashToken(refreshToken),
      family,
      tokenVersion: user.tokenVersion,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_MS),
    });

    return {
      accessToken,
      refreshToken,
      tokenType: "Bearer",
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    };
  }

  async function verifyAccessToken(token: string) {
    try {
      const payload = await verify(token, secret, "HS256");
      if (typeof payload.sub !== "string" || typeof payload.ver !== "number")
        return null;
      return { userId: payload.sub, tokenVersion: payload.ver };
    } catch {
      return null;
    }
  }

  /** Échange un jeton de renouvellement contre une nouvelle session ; l'ancien devient inutilisable. */
  async function rotate(refreshToken: string) {
    const tokenHash = hashToken(refreshToken);
    const current = await RefreshToken.findOneAndUpdate(
      { tokenHash, revokedAt: null, expiresAt: { $gt: new Date() } },
      { $set: { revokedAt: new Date() } },
    );

    if (!current) {
      // Un jeton déjà utilisé qui revient a probablement été volé : on coupe toute la session.
      const reused = await RefreshToken.findOne({ tokenHash });
      if (reused) await revokeFamily(reused.family);
      throw invalidRefreshToken();
    }

    const user = await getActiveUser(current.userId);
    if (!user || user.tokenVersion !== current.tokenVersion) {
      await revokeFamily(current.family);
      throw invalidRefreshToken();
    }
    return { user, session: await issueSession(user, current.family) };
  }

  async function revoke(refreshToken: string) {
    const token = await RefreshToken.findOne({
      tokenHash: hashToken(refreshToken),
    });
    if (token) await revokeFamily(token.family);
  }

  return { issueSession, verifyAccessToken, rotate, revoke };
}
