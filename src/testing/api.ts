import { randomUUID } from "node:crypto";
import { expect } from "vitest";
import { createApp } from "../app.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

export const TEST_JWT_SECRET = "secret-de-test-uniquement-".padEnd(48, "x");
export const TEST_PASSWORD = "mot-de-passe-de-test";

/** Application de test : secret connu, pas de limite de tentatives. */
export const createTestApp = (
  options: Partial<Parameters<typeof createApp>[0]> = {},
) => createApp({ jwtSecret: TEST_JWT_SECRET, rateLimit: false, ...options });

export const uniqueEmail = (prefix: string) =>
  `${prefix}-${randomUUID()}@exemple.fr`;

export interface Member {
  businessId: string;
  token: string;
  refreshToken: string;
  email: string;
  user: Json;
}

/** Appelle l'API en JSON, sans ouvrir de port. */
export function apiClient(app = createTestApp()) {
  const request = async (
    method: string,
    path: string,
    body?: unknown,
    token?: string,
  ) => {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await app.request(`/api/v1${path}`, {
      method,
      headers,
      body: body === undefined ? null : JSON.stringify(body),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: (text ? JSON.parse(text) : undefined) as Json,
    };
  };

  /** Inscrit un commerce et renvoie son gérant connecté. */
  const signup = async (
    type = "coiffure",
  ): Promise<Member & { business: Json }> => {
    const email = uniqueEmail("gerant");
    const { status, body } = await request("POST", "/businesses", {
      name: "Commerce de test",
      type,
      manager: { name: "Gérant", email, password: TEST_PASSWORD },
    });
    expect(status).toBe(201);
    return {
      business: body.business,
      businessId: body.business.id,
      user: body.user,
      token: body.accessToken,
      refreshToken: body.refreshToken,
      email,
    };
  };

  /** Le gérant crée un utilisateur, qui se connecte. */
  const addUser = async (
    owner: Member,
    role: string,
    extra: object = {},
  ): Promise<Member> => {
    const email = uniqueEmail(role);
    const created = await request(
      "POST",
      `/businesses/${owner.businessId}/users`,
      { name: role, email, password: TEST_PASSWORD, role, ...extra },
      owner.token,
    );
    expect(created.status).toBe(201);

    const login = await request("POST", "/auth/login", {
      email,
      password: TEST_PASSWORD,
    });
    expect(login.status).toBe(200);
    return {
      businessId: owner.businessId,
      user: created.body,
      token: login.body.accessToken,
      refreshToken: login.body.refreshToken,
      email,
    };
  };

  return { request, signup, addUser };
}
