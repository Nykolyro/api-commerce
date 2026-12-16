import { expect, test } from "vitest";
import { paginated, paginationSchema, toSkip } from "./pagination.js";

const schema = paginationSchema(["name", "createdAt"], "-createdAt");

test("applique les valeurs par défaut", () => {
  expect(schema.parse({})).toEqual({ page: 1, limit: 20, sort: "-createdAt" });
});

test("convertit la query string", () => {
  expect(schema.parse({ page: "3", limit: "50", sort: "name" })).toEqual({
    page: 3,
    limit: 50,
    sort: "name",
  });
});

test.each([
  { page: "0" },
  { limit: "101" },
  { limit: "abc" },
  { sort: "password" },
])("refuse %o", (query) => {
  expect(schema.safeParse(query).success).toBe(false);
});

test("calcule le décalage et la réponse", () => {
  expect(toSkip({ page: 3, limit: 20 })).toBe(40);
  expect(paginated(["a"], 41, { page: 3, limit: 20 })).toEqual({
    data: ["a"],
    meta: { page: 3, limit: 20, total: 41 },
  });
});
