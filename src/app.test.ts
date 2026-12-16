import { expect, test } from "vitest";
import { app } from "./app.js";

test("GET /health répond 200", async () => {
  const response = await app.request("/health");

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});
