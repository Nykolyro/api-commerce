import { sign } from "hono/jwt";
import mongoose from "mongoose";
import { describe, expect, test } from "vitest";
import {
  apiClient,
  createTestApp,
  TEST_JWT_SECRET,
  TEST_PASSWORD,
  uniqueEmail,
} from "../../testing/api.js";
import { useDatabase } from "../../testing/database.js";

useDatabase();
const { request, signup, addUser } = apiClient();

const me = (token?: string) => request("GET", "/auth/me", undefined, token);
const login = (email: string, password = TEST_PASSWORD) =>
  request("POST", "/auth/login", { email, password });
const refresh = (refreshToken: string) =>
  request("POST", "/auth/refresh", { refreshToken });

describe("connexion", () => {
  test("ouvre une session ; l'email est insensible à la casse et aux espaces", async () => {
    const owner = await signup();
    const { status, body } = await login(`  ${owner.email.toUpperCase()} `);

    expect(status).toBe(200);
    expect(body).toMatchObject({
      tokenType: "Bearer",
      expiresIn: 900,
      user: { email: owner.email, role: "gerant" },
    });
    expect((await me(body.accessToken)).body.id).toBe(owner.user.id);
  });

  test("ne renvoie jamais le hachage du mot de passe et le stocke en argon2id", async () => {
    const owner = await signup();
    for (const user of [
      owner.user,
      (await login(owner.email)).body.user,
      (await me(owner.token)).body,
    ]) {
      expect(user).not.toHaveProperty("passwordHash");
      expect(user).not.toHaveProperty("tokenVersion");
    }

    const stored = await mongoose.connection
      .collection("users")
      .findOne({ email: owner.email });
    expect(stored?.passwordHash).toMatch(
      /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/,
    );
  });

  test("répond la même chose pour un mauvais mot de passe et un email inconnu", async () => {
    const owner = await signup();
    const wrongPassword = await login(owner.email, "mauvais-mot-de-passe");
    const unknownEmail = await login(uniqueEmail("inconnu"));

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.body).toEqual(wrongPassword.body);
    expect(wrongPassword.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  test("limite les tentatives de connexion", async () => {
    const limited = apiClient(createTestApp({ rateLimit: true }));
    const attempt = () =>
      limited.request("POST", "/auth/login", {
        email: "x@exemple.fr",
        password: "x",
      });
    for (let i = 0; i < 10; i++) expect((await attempt()).status).toBe(401);

    const blocked = await attempt();
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS");
  });
});

describe("jeton d'accès", () => {
  const now = () => Math.floor(Date.now() / 1000);

  test.each([
    ["absent", undefined],
    ["mal formé", "abc.def.ghi"],
  ])("refuse un jeton %s", async (_label, token) => {
    const { status, body } = await me(token);
    expect(status).toBe(401);
    expect(body.error.code).toBe("UNAUTHENTICATED");
  });

  test("refuse un jeton signé avec un autre secret, expiré ou non signé", async () => {
    const { user } = await signup();
    const forged = await sign(
      { sub: user.id, ver: 0, exp: now() + 60 },
      "autre-secret".padEnd(48, "x"),
      "HS256",
    );
    const expired = await sign(
      { sub: user.id, ver: 0, exp: now() - 1 },
      TEST_JWT_SECRET,
      "HS256",
    );
    const encode = (value: object) =>
      Buffer.from(JSON.stringify(value)).toString("base64url");
    const unsigned = `${encode({ alg: "none", typ: "JWT" })}.${encode({ sub: user.id, ver: 0, exp: now() + 60 })}.`;

    for (const token of [forged, expired, unsigned])
      expect((await me(token)).status).toBe(401);
  });
});

describe("renouvellement et déconnexion", () => {
  test("échange le jeton de renouvellement contre une nouvelle session", async () => {
    const owner = await signup();
    const refreshed = await refresh(owner.refreshToken);

    expect(refreshed.status).toBe(200);
    expect(refreshed.body.refreshToken).not.toBe(owner.refreshToken);
    expect((await me(refreshed.body.accessToken)).status).toBe(200);
  });

  test("coupe toute la session si un ancien jeton est réutilisé", async () => {
    const owner = await signup();
    const first = await refresh(owner.refreshToken);

    const reuse = await refresh(owner.refreshToken);
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe("INVALID_REFRESH_TOKEN");
    // Le jeton obtenu juste avant est révoqué lui aussi.
    expect((await refresh(first.body.refreshToken)).status).toBe(401);
  });

  test("la déconnexion révoque cette session, sans toucher aux autres", async () => {
    const owner = await signup();
    const otherDevice = (await login(owner.email)).body;

    expect(
      (
        await request("POST", "/auth/logout", {
          refreshToken: owner.refreshToken,
        })
      ).status,
    ).toBe(204);
    expect((await refresh(owner.refreshToken)).status).toBe(401);
    expect((await refresh(otherDevice.refreshToken)).status).toBe(200);
  });

  test("refuse un jeton de renouvellement inconnu", async () => {
    expect((await refresh("inconnu")).status).toBe(401);
  });
});

describe("changement de mot de passe", () => {
  const newPassword = "nouveau-mot-de-passe";

  test("invalide les anciens jetons et renvoie une nouvelle session", async () => {
    const owner = await signup();
    const { status, body } = await request(
      "POST",
      "/auth/password",
      { currentPassword: TEST_PASSWORD, newPassword },
      owner.token,
    );

    expect(status).toBe(200);
    expect((await me(body.accessToken)).status).toBe(200);
    expect((await me(owner.token)).status).toBe(401);
    expect((await refresh(owner.refreshToken)).status).toBe(401);
    expect((await login(owner.email)).status).toBe(401);
    expect((await login(owner.email, newPassword)).status).toBe(200);
  });

  test.each([
    [
      { currentPassword: "mauvais-mot-de-passe", newPassword },
      "INVALID_PASSWORD",
    ],
    [
      { currentPassword: TEST_PASSWORD, newPassword: "court" },
      "VALIDATION_ERROR",
    ],
  ])("refuse %o", async (input, code) => {
    const owner = await signup();
    const { status, body } = await request(
      "POST",
      "/auth/password",
      input,
      owner.token,
    );

    expect(status).toBe(400);
    expect(body.error.code).toBe(code);
    expect((await me(owner.token)).status).toBe(200);
  });

  test("exige d'être connecté", async () => {
    expect(
      (
        await request("POST", "/auth/password", {
          currentPassword: TEST_PASSWORD,
          newPassword,
        })
      ).status,
    ).toBe(401);
  });
});

test("un compte désactivé perd immédiatement l'accès", async () => {
  const owner = await signup();
  const employee = await addUser(owner, "employe");
  await request(
    "DELETE",
    `/businesses/${owner.businessId}/users/${employee.user.id}`,
    undefined,
    owner.token,
  );

  expect((await me(employee.token)).status).toBe(401);
  expect((await refresh(employee.refreshToken)).status).toBe(401);
  expect((await login(employee.email)).status).toBe(401);
});
