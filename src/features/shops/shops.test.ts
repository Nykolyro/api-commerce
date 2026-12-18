import { expect, test } from "vitest";
import { apiClient, type Member } from "../../testing/api.js";
import { useDatabase } from "../../testing/database.js";

useDatabase();
const { request, signup, addUser } = apiClient();

const shopsOf = (member: Member) => `/businesses/${member.businessId}/shops`;

const createShop = async (owner: Member, body: object) => {
  const response = await request("POST", shopsOf(owner), body, owner.token);
  expect(response.status).toBe(201);
  return response.body;
};

test("le gérant crée, lit, modifie puis désactive une boutique", async () => {
  const owner = await signup();
  const openingHours = [
    { day: 1, opens: "09:00", closes: "12:00" },
    { day: 1, opens: "14:00", closes: "19:00" },
  ];
  const created = await createShop(owner, { name: "Centre", openingHours });
  expect(created).toMatchObject({ name: "Centre", active: true, openingHours });

  const shop = `${shopsOf(owner)}/${created.id}`;
  expect((await request("GET", shop, undefined, owner.token)).body).toEqual(
    created,
  );

  const updated = await request(
    "PATCH",
    shop,
    { name: "Centre-ville" },
    owner.token,
  );
  expect(updated.body).toMatchObject({ name: "Centre-ville", openingHours });

  expect((await request("DELETE", shop, undefined, owner.token)).status).toBe(
    204,
  );
  expect((await request("GET", shop, undefined, owner.token)).body.active).toBe(
    false,
  );
});

test("isole les boutiques de chaque commerce", async () => {
  const [ownerA, ownerB] = [await signup(), await signup()];
  const shop = await createShop(ownerA, { name: "Boutique A" });

  // Même avec l'identifiant exact, B ne peut atteindre ni le commerce A ni ses boutiques.
  const viaA = `${shopsOf(ownerA)}/${shop.id}`;
  expect((await request("GET", viaA, undefined, ownerB.token)).status).toBe(
    404,
  );
  expect(
    (await request("PATCH", viaA, { name: "Piratée" }, ownerB.token)).status,
  ).toBe(404);

  const viaB = `${shopsOf(ownerB)}/${shop.id}`;
  expect((await request("GET", viaB, undefined, ownerB.token)).status).toBe(
    404,
  );
  expect(
    (await request("PATCH", viaB, { name: "Piratée" }, ownerB.token)).status,
  ).toBe(404);
  expect((await request("DELETE", viaB, undefined, ownerB.token)).status).toBe(
    404,
  );
  expect(
    (await request("GET", shopsOf(ownerB), undefined, ownerB.token)).body.data,
  ).toEqual([]);

  expect((await request("GET", viaA, undefined, ownerA.token)).body).toEqual(
    shop,
  );
});

test("refuse de choisir ou de changer le commerce d'une boutique", async () => {
  const owner = await signup();
  const other = await signup();
  const shop = await createShop(owner, { name: "A" });

  const create = await request(
    "POST",
    shopsOf(owner),
    { name: "B", businessId: other.businessId },
    owner.token,
  );
  expect(create.status).toBe(400);
  const update = await request(
    "PATCH",
    `${shopsOf(owner)}/${shop.id}`,
    { businessId: other.businessId },
    owner.token,
  );
  expect(update.status).toBe(400);
});

test("un employé ne voit que ses boutiques et ne peut pas les gérer", async () => {
  const owner = await signup();
  const [mine, notMine] = [
    await createShop(owner, { name: "A" }),
    await createShop(owner, { name: "B" }),
  ];
  const employee = await addUser(owner, "employe", { shopIds: [mine.id] });
  const get = (path: string) => request("GET", path, undefined, employee.token);

  expect(
    (await get(shopsOf(owner))).body.data.map(
      (shop: { id: string }) => shop.id,
    ),
  ).toEqual([mine.id]);
  expect((await get(`${shopsOf(owner)}/${mine.id}`)).status).toBe(200);
  expect((await get(`${shopsOf(owner)}/${notMine.id}`)).status).toBe(404);

  expect(
    (await request("POST", shopsOf(owner), { name: "C" }, employee.token))
      .status,
  ).toBe(403);
  const rename = await request(
    "PATCH",
    `${shopsOf(owner)}/${mine.id}`,
    { name: "X" },
    employee.token,
  );
  expect(rename.status).toBe(403);
  expect(
    (
      await request(
        "DELETE",
        `${shopsOf(owner)}/${mine.id}`,
        undefined,
        employee.token,
      )
    ).status,
  ).toBe(403);
});

test("un comptable voit toutes les boutiques, en lecture seule", async () => {
  const owner = await signup();
  await createShop(owner, { name: "A" });
  await createShop(owner, { name: "B" });
  const accountant = await addUser(owner, "comptable");

  expect(
    (await request("GET", shopsOf(owner), undefined, accountant.token)).body
      .meta.total,
  ).toBe(2);
  expect(
    (await request("POST", shopsOf(owner), { name: "C" }, accountant.token))
      .status,
  ).toBe(403);
});

test("pagine et trie", async () => {
  const owner = await signup();
  for (const name of ["B", "C", "A"]) await createShop(owner, { name });

  const names = async (query: string) => {
    const { body } = await request(
      "GET",
      `${shopsOf(owner)}?${query}`,
      undefined,
      owner.token,
    );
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
  const owner = await signup();
  for (const id of ["0123456789abcdef01234567", "abc"]) {
    expect(
      (await request("GET", `${shopsOf(owner)}/${id}`, undefined, owner.token))
        .status,
    ).toBe(404);
  }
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
  const owner = await signup();
  expect(
    (
      await request(
        "POST",
        shopsOf(owner),
        { name: "A", openingHours },
        owner.token,
      )
    ).status,
  ).toBe(400);
});
