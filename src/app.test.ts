import { Hono } from "hono";
import { beforeAll, beforeEach, expect, test, vi } from "vitest";
import { z } from "zod";
import { isDatabaseReady } from "./core/config/db.js";
import { AppError } from "./core/errors/app-error.js";
import { validate } from "./core/http/validate.js";
import type { AppEnv } from "./core/types/hono-env.js";
import { apiClient, createTestApp } from "./testing/api.js";
import { useDatabase } from "./testing/database.js";

vi.mock("./core/config/db.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./core/config/db.js")>()),
  isDatabaseReady: vi.fn(),
}));

useDatabase();

const router = new Hono<AppEnv>()
  .get("/", (c) => c.json({ businessId: c.get("businessId") }))
  .post("/", validate("json", z.object({ quantity: z.number() })), (c) =>
    c.json(c.req.valid("json"), 201),
  )
  .get("/conflict", () => {
    throw new AppError("STOCK_INSUFFICIENT", "Stock insuffisant", 409);
  })
  .get("/crash", () => {
    throw new Error("détail interne");
  });

const app = createTestApp({
  corsOrigins: ["https://front.test"],
  features: [{ path: "/demo", module: "stock", router }],
});
let base: string;
let businessId: string;
let auth: Record<string, string>;

beforeAll(async () => {
  const owner = await apiClient(app).signup();
  businessId = owner.businessId;
  base = `/api/v1/businesses/${businessId}/demo`;
  auth = { Authorization: `Bearer ${owner.token}` };
});

beforeEach(() => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test.each([
  [true, 200, { status: "ok", database: "up" }],
  [false, 503, { status: "unavailable", database: "down" }],
])(
  "GET /health avec base prête = %s répond %i",
  async (ready, status, body) => {
    vi.mocked(isDatabaseReady).mockResolvedValue(ready);
    const response = await app.request("/health");

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual(body);
  },
);

test("monte les features du registre sous le commerce", async () => {
  const response = await app.request(base, { headers: auth });

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ businessId });
});

test("exige un jeton d'accès sur les routes d'un commerce", async () => {
  const response = await app.request(base);

  expect(response.status).toBe(401);
  expect(await response.json()).toMatchObject({
    error: { code: "UNAUTHENTICATED" },
  });
});

test("renvoie une AppError au format commun", async () => {
  const response = await app.request(`${base}/conflict`, { headers: auth });

  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({
    error: { code: "STOCK_INSUFFICIENT", message: "Stock insuffisant" },
  });
});

test("masque le détail des erreurs inattendues mais les journalise", async () => {
  const response = await app.request(`${base}/crash`, { headers: auth });

  expect(response.status).toBe(500);
  expect(await response.text()).not.toContain("détail interne");
  expect(console.error).toHaveBeenCalledOnce();
});

test("répond 404 au format commun", async () => {
  const response = await app.request("/inconnu");

  expect(response.status).toBe(404);
  expect(await response.json()).toMatchObject({ error: { code: "NOT_FOUND" } });
});

test.each([
  ['{"quantity":2}', 201, undefined],
  ['{"quantity":"deux"}', 400, "VALIDATION_ERROR"],
  ["{mal formé", 400, "HTTP_ERROR"],
])("valide le corps %s", async (body, status, code) => {
  const response = await app.request(base, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body,
  });

  expect(response.status).toBe(status);
  const json = (await response.json()) as { error?: { code: string } };
  expect(json.error?.code).toBe(code);
});

test("n'autorise en CORS que les origines configurées", async () => {
  const origin = async (value: string) =>
    (
      await app.request(base, { headers: { ...auth, Origin: value } })
    ).headers.get("Access-Control-Allow-Origin");

  expect(await origin("https://front.test")).toBe("https://front.test");
  expect(await origin("https://autre.test")).toBeNull();
});

test("journalise la requête sans la query string", async () => {
  await app.request(`${base}?search=dupont`, { headers: auth });

  const line = JSON.parse(vi.mocked(console.log).mock.lastCall?.[0] as string);
  expect(line).toMatchObject({ method: "GET", path: base, status: 200 });
  expect(line.requestId).toBeTruthy();
});
