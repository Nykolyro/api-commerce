import { describe, expect, test } from "vitest";
import {
  apiClient,
  type Member,
  TEST_PASSWORD,
  uniqueEmail,
} from "../../testing/api.js";
import { useDatabase } from "../../testing/database.js";

useDatabase();
const { request, signup, addUser } = apiClient();

const usersOf = (member: Member) => `/businesses/${member.businessId}/users`;
const newUser = (role = "employe") => ({
  name: "Nouveau",
  email: uniqueEmail(role),
  password: TEST_PASSWORD,
  role,
});

describe("gestion par le gérant", () => {
  test("crée, liste, modifie puis désactive un utilisateur", async () => {
    const owner = await signup();
    const created = await request(
      "POST",
      usersOf(owner),
      newUser("comptable"),
      owner.token,
    );

    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      role: "comptable",
      active: true,
      createdBy: owner.user.id,
    });
    expect(created.body).not.toHaveProperty("passwordHash");

    const list = await request("GET", usersOf(owner), undefined, owner.token);
    expect(list.body.meta.total).toBe(2);

    const user = `${usersOf(owner)}/${created.body.id}`;
    const updated = await request(
      "PATCH",
      user,
      { name: "Renommé", role: "employe" },
      owner.token,
    );
    expect(updated.body).toMatchObject({ name: "Renommé", role: "employe" });

    expect((await request("DELETE", user, undefined, owner.token)).status).toBe(
      204,
    );
    expect(
      (await request("GET", user, undefined, owner.token)).body.active,
    ).toBe(false);
  });

  test("rattache un employé à des boutiques de son commerce uniquement", async () => {
    const owner = await signup();
    const other = await signup();
    const shop = (member: Member) =>
      request(
        "POST",
        `/businesses/${member.businessId}/shops`,
        { name: "B" },
        member.token,
      );
    const [mine, foreign] = [
      (await shop(owner)).body,
      (await shop(other)).body,
    ];

    const ok = await request(
      "POST",
      usersOf(owner),
      { ...newUser(), shopIds: [mine.id] },
      owner.token,
    );
    expect(ok.body.shopIds).toEqual([mine.id]);

    const ko = await request(
      "POST",
      usersOf(owner),
      { ...newUser(), shopIds: [foreign.id] },
      owner.token,
    );
    expect(ko.status).toBe(422);
    expect(ko.body.error.code).toBe("SHOP_NOT_FOUND");
  });

  test("refuse un email déjà pris, même dans un autre commerce", async () => {
    const owner = await signup();
    const other = await signup();
    const { status, body } = await request(
      "POST",
      usersOf(owner),
      { ...newUser(), email: other.email },
      owner.token,
    );

    expect(status).toBe(409);
    expect(body.error.code).toBe("EMAIL_TAKEN");
  });

  test.each([
    { role: "admin" },
    { password: "court" },
    { email: "pas-un-email" },
    { businessId: "0123456789abcdef01234567" },
  ])("refuse %o", async (input) => {
    const owner = await signup();
    expect(
      (
        await request(
          "POST",
          usersOf(owner),
          { ...newUser(), ...input },
          owner.token,
        )
      ).status,
    ).toBe(400);
  });

  test("garde toujours au moins un gérant actif", async () => {
    const owner = await signup();
    const self = `${usersOf(owner)}/${owner.user.id}`;

    for (const [method, body] of [
      ["PATCH", { role: "employe" }],
      ["PATCH", { active: false }],
      ["DELETE", undefined],
    ] as const) {
      const response = await request(method, self, body, owner.token);
      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe("LAST_MANAGER");
    }

    // Avec un second gérant, le premier peut changer de rôle.
    await addUser(owner, "gerant");
    expect(
      (await request("PATCH", self, { role: "comptable" }, owner.token)).status,
    ).toBe(200);
  });

  test("le changement de rôle s'applique tout de suite, sans reconnexion", async () => {
    const owner = await signup();
    const colleague = await addUser(owner, "gerant");
    expect(
      (await request("GET", usersOf(owner), undefined, colleague.token)).status,
    ).toBe(200);

    await request(
      "PATCH",
      `${usersOf(owner)}/${colleague.user.id}`,
      { role: "employe" },
      owner.token,
    );
    expect(
      (await request("GET", usersOf(owner), undefined, colleague.token)).status,
    ).toBe(403);
  });

  test("réinitialise le mot de passe d'un utilisateur et coupe ses sessions", async () => {
    const owner = await signup();
    const employee = await addUser(owner, "employe");
    const password = "mot-de-passe-temporaire";

    const reset = await request(
      "POST",
      `${usersOf(owner)}/${employee.user.id}/password`,
      { password },
      owner.token,
    );
    expect(reset.status).toBe(204);
    expect(
      (await request("GET", "/auth/me", undefined, employee.token)).status,
    ).toBe(401);
    expect(
      (
        await request("POST", "/auth/login", {
          email: employee.email,
          password,
        })
      ).status,
    ).toBe(200);
  });
});

describe("droits", () => {
  test.each(["employe", "comptable"])(
    "un %s ne peut pas gérer les utilisateurs",
    async (role) => {
      const owner = await signup();
      const member = await addUser(owner, role);
      const target = `${usersOf(owner)}/${owner.user.id}`;

      for (const [method, path, body] of [
        ["GET", usersOf(owner), undefined],
        ["POST", usersOf(owner), newUser("gerant")],
        ["GET", target, undefined],
        ["PATCH", target, { active: false }],
        ["DELETE", target, undefined],
        ["POST", `${target}/password`, { password: "piratage-du-gerant" }],
        // Pas même sur son propre compte : il ne peut pas se promouvoir gérant.
        ["PATCH", `${usersOf(owner)}/${member.user.id}`, { role: "gerant" }],
      ] as const) {
        const response = await request(method, path, body, member.token);
        expect(response.status).toBe(403);
        expect(response.body.error.code).toBe("FORBIDDEN");
      }
    },
  );

  test("un utilisateur du commerce A ne voit rien du commerce B", async () => {
    const ownerA = await signup();
    const ownerB = await signup();
    const userB = `${usersOf(ownerB)}/${ownerB.user.id}`;

    for (const [method, path, body] of [
      ["GET", `/businesses/${ownerB.businessId}`, undefined],
      ["GET", usersOf(ownerB), undefined],
      ["GET", userB, undefined],
      ["PATCH", userB, { active: false }],
      ["GET", `/businesses/${ownerB.businessId}/shops`, undefined],
      ["GET", `/businesses/${ownerB.businessId}/categories`, undefined],
    ] as const) {
      const response = await request(method, path, body, ownerA.token);
      expect(response.status).toBe(404);
      expect(response.body.error.code).toBe("BUSINESS_NOT_FOUND");
    }

    // Même par le chemin de son propre commerce, l'identifiant d'un utilisateur de B est introuvable.
    const viaA = await request(
      "GET",
      `${usersOf(ownerA)}/${ownerB.user.id}`,
      undefined,
      ownerA.token,
    );
    expect(viaA.status).toBe(404);
    expect(
      (await request("GET", usersOf(ownerA), undefined, ownerA.token)).body.meta
        .total,
    ).toBe(1);
  });
});
