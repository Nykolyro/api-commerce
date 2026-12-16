import { expect, test } from "vitest";
import { parseEnv } from "./env.js";

const valid = {
  MONGO_URI: "mongodb://127.0.0.1:27017/test",
  JWT_SECRET: "x".repeat(32),
};

test("applique les valeurs par défaut et convertit les types", () => {
  expect(parseEnv(valid)).toMatchObject({
    PORT: 3000,
    NODE_ENV: "development",
    CORS_ORIGINS: [],
  });
  expect(
    parseEnv({
      ...valid,
      PORT: "8080",
      CORS_ORIGINS: "https://a.fr, https://b.fr",
    }),
  ).toMatchObject({
    PORT: 8080,
    CORS_ORIGINS: ["https://a.fr", "https://b.fr"],
  });
});

test.each([
  ["MONGO_URI", undefined],
  ["MONGO_URI", "http://exemple.fr"],
  ["PORT", "abc"],
  ["JWT_SECRET", undefined],
])("refuse %s = %s", (name, value) => {
  expect(() => parseEnv({ ...valid, [name]: value })).toThrow(name);
});

test("ne révèle pas la valeur d'un secret invalide", () => {
  expect(() => parseEnv({ ...valid, JWT_SECRET: "trop-court" })).toThrow(
    expect.objectContaining({
      message: expect.not.stringContaining("trop-court"),
    }),
  );
});
