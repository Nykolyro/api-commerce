import type { ErrorHandler, NotFoundHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import type { AppEnv } from "../types/hono-env.js";
import { AppError } from "./app-error.js";

export const errorHandler: ErrorHandler<AppEnv> = (error, c) => {
  if (error instanceof AppError) {
    return c.json(
      { error: { code: error.code, message: error.message } },
      error.status,
    );
  }

  // Erreurs levées par Hono lui-même, par exemple un corps JSON mal formé.
  if (error instanceof HTTPException && error.status < 500) {
    return c.json(
      { error: { code: "HTTP_ERROR", message: error.message } },
      error.status,
    );
  }

  console.error(`[${c.get("requestId")}]`, error);
  return c.json(
    { error: { code: "INTERNAL_ERROR", message: "Erreur interne du serveur" } },
    500,
  );
};

export const notFoundHandler: NotFoundHandler<AppEnv> = (c) =>
  c.json(
    { error: { code: "NOT_FOUND", message: "Ressource introuvable" } },
    404,
  );
