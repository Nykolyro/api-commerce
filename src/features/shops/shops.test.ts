import { expect, test } from "vitest";
import { apiClient } from "../../testing/api.js";
import { useDatabase } from "../../testing/database.js";

useDatabase();
const { request, createBusiness } = apiClient();

const shopsPath = async () =>
  `/businesses/${(await createBusiness()).id}/shops`;

test("crée, lit, modifie puis désactive une boutique", async () => {
  const path = await shopsPath();
  const openingHours = [
    { day: 1, opens: "09:00", closes: "12:00" },
    { day: 1, opens: "14:00", closes: "19:00" },
  ];
  const created = await request("POST", path, { name: "Centre", openingHours });
  expect(created.status).toBe(201);
  expect(created.body).toMatchObject({
    name: "Centre",
    active: true,
    openingHours,
  });

  const shop = `${path}/${created.body.id}`;
  expect((await request("GET", shop)).body).toEqual(created.body);

  const updated = await request("PATCH", shop, { name: "Centre-ville" });
  expect(updated.body).toMatchObject({ name: "Centre-ville", openingHours });

  expect((await request("DELETE", shop)).status).toBe(204);
  expect((await request("GET", shop)).body.active).toBe(false);
});

test("isole les boutiques de chaque commerce", async () => {
  const [pathA, pathB] = [await shopsPath(), await shopsPath()];
  const { body: shop } = await request("POST", pathA, { name: "Boutique A" });
  const fromB = `${pathB}/${shop.id}`;

  expect((await request("GET", fromB)).status).toBe(404);
  expect((await request("PATCH", fromB, { name: "Piratée" })).status).toBe(404);
  expect((await request("DELETE", fromB)).status).toBe(404);
  expect((await request("GET", pathB)).body.data).toEqual([]);
  expect((await request("GET", `${pathA}/${shop.id}`)).body).toEqual(shop);
});

test("refuse de choisir ou de changer le commerce d'une boutique", async () => {
  const path = await shopsPath();
  const other = await createBusiness();
  const { body: shop } = await request("POST", path, { name: "A" });

  expect(
    (await request("POST", path, { name: "B", businessId: other.id })).status,
  ).toBe(400);
  expect(
    (await request("PATCH", `${path}/${shop.id}`, { businessId: other.id }))
      .status,
  ).toBe(400);
});

test("pagine et trie", async () => {
  const path = await shopsPath();
  for (const name of ["B", "C", "A"]) await request("POST", path, { name });

  const names = async (query: string) => {
    const { body } = await request("GET", `${path}?${query}`);
    return [body.data.map((shop: { name: string }) => shop.name), body.meta];
  };
  expect(await names("limit=2")).toEqual([
    ["A", "B"],
    { page: 1, limit: 2, total: 3 },
  ]);
  expect(await names("limit=2&page=2")).toEqual([
    ["C"],
    { page: 2, limit: 2, total: 3 },
  ]);
  expect((await names("sort=-name"))[0]).toEqual(["C", "B", "A"]);
});

test("répond 404 pour une boutique inconnue ou un identifiant mal formé", async () => {
  const path = await shopsPath();
  expect(
    (await request("GET", `${path}/0123456789abcdef01234567`)).status,
  ).toBe(404);
  expect((await request("GET", `${path}/abc`)).status).toBe(404);
});

test.each([
  [[{ day: 8, opens: "09:00", closes: "12:00" }]],
  [[{ day: 1, opens: "9h", closes: "12:00" }]],
  [[{ day: 1, opens: "12:00", closes: "09:00" }]],
  [
    [
      { day: 1, opens: "09:00", closes: "13:00" },
      { day: 1, opens: "12:00", closes: "18:00" },
    ],
  ],
])("refuse les horaires %o", async (openingHours) => {
  expect(
    (await request("POST", await shopsPath(), { name: "A", openingHours }))
      .status,
  ).toBe(400);
});
