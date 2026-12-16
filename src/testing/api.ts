import { expect } from "vitest";
import { createApp } from "../app.js";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = any;

/** Appelle l'API en JSON, sans ouvrir de port. */
export function apiClient(app = createApp()) {
  const request = async (method: string, path: string, body?: unknown) => {
    const response = await app.request(`/api/v1${path}`, {
      method,
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? null : JSON.stringify(body),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: (text ? JSON.parse(text) : undefined) as Json,
    };
  };

  const createBusiness = async (
    type = "coiffure",
    name = "Commerce de test",
  ) => {
    const { status, body } = await request("POST", "/businesses", {
      name,
      type,
    });
    expect(status).toBe(201);
    return body;
  };

  return { request, createBusiness };
}
