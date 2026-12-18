import mongoose from "mongoose";
import { describe, expect, test } from "vitest";
import {
  apiClient,
  createTestApp,
  TEST_PASSWORD,
  uniqueEmail,
} from "../../testing/api.js";
import { useDatabase } from "../../testing/database.js";
import { features } from "../index.js";

useDatabase();
const { request, signup, addUser } = apiClient();
const UNKNOWN_ID = "0123456789abcdef01234567";

const manager = () => ({
  name: "Gérant",
  email: uniqueEmail("gerant"),
  password: TEST_PASSWORD,
});

const countDocuments = () =>
  Promise.all(
    ["businesses", "categories", "users"].map((name) =>
      mongoose.connection.collection(name).countDocuments(),
    ),
  );

test("GET /business-types liste les 4 métiers, sans connexion", async () => {
  const { status, body } = await request("GET", "/business-types");

  expect(status).toBe(200);
  expect(body.data.map((preset: { type: string }) => preset.type)).toEqual([
    "coiffure",
    "esthetique",
    "tatoueur",
    "epicerie",
  ]);
});

describe("création par inscription", () => {
  test("copie les réglages du preset : une épicerie et un tatoueur diffèrent", async () => {
    const { business: grocery, user } = await signup("epicerie");
    const { business: tattooist } = await signup("tatoueur");

    expect(grocery.modules).toEqual([
      "catalogue",
      "stock",
      "caisse",
      "fournisseurs",
      "factures",
    ]);
    expect(tattooist.modules).toEqual([
      "catalogue",
      "caisse",
      "clients",
      "rendezvous",
      "devis",
      "factures",
    ]);
    expect(grocery.settings).toEqual({
      defaultVatRate: 550,
      quotePrefix: "D",
      invoicePrefix: "F",
      creditNotePrefix: "A",
    });
    expect(grocery.currency).toBe("EUR");
    expect(grocery.id).toMatch(/^[a-f\d]{24}$/);
    expect(grocery).not.toHaveProperty("_id");
    expect(grocery).not.toHaveProperty("__v");
    expect(user).toMatchObject({
      role: "gerant",
      businessId: grocery.id,
      active: true,
    });
  });

  test("crée les catégories par défaut du métier", async () => {
    const owner = await signup("tatoueur");
    const { body } = await request(
      "GET",
      `/businesses/${owner.businessId}/categories`,
      undefined,
      owner.token,
    );

    expect(
      body.data.map((category: { name: string }) => category.name),
    ).toEqual(["Piercings", "Retouches", "Tatouages"]);
  });

  test("n'enregistre rien si les données par défaut échouent", async () => {
    const failing = {
      ...features[0]!,
      onBusinessCreated: () => Promise.reject(new Error("échec")),
    };
    const api = apiClient(createTestApp({ features: [...features, failing] }));

    const before = await countDocuments();
    const { status } = await api.request("POST", "/businesses", {
      name: "Raté",
      type: "coiffure",
      manager: manager(),
    });

    expect(status).toBe(500);
    expect(await countDocuments()).toEqual(before);
  });

  test("refuse un email déjà utilisé, sans créer de commerce", async () => {
    const { email } = await signup();
    const before = await countDocuments();
    const { status, body } = await request("POST", "/businesses", {
      name: "Doublon",
      type: "coiffure",
      manager: { ...manager(), email: email.toUpperCase() },
    });

    expect(status).toBe(409);
    expect(body.error.code).toBe("EMAIL_TAKEN");
    expect(await countDocuments()).toEqual(before);
  });

  test.each([
    [{ name: "X", type: "boulangerie" }],
    [{ name: " ", type: "coiffure" }],
    [{ type: "coiffure" }],
    [{ name: "X", type: "coiffure", siret: "123" }],
    [{ name: "X", type: "coiffure", modules: ["devis"] }],
    [{ name: "X", type: "coiffure", settings: { defaultVatRate: 5.5 } }],
    [
      {
        name: "X",
        type: "coiffure",
        manager: { name: "G", email: "pas-un-email", password: TEST_PASSWORD },
      },
    ],
    [
      {
        name: "X",
        type: "coiffure",
        manager: { name: "G", email: "g@exemple.fr", password: "court" },
      },
    ],
    [
      {
        name: "X",
        type: "coiffure",
        manager: { ...manager(), role: "comptable" },
      },
    ],
  ])("refuse %o", async (input) => {
    const { status, body } = await request("POST", "/businesses", {
      manager: manager(),
      ...input,
    });

    expect(status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  test("ne crée rien sans gérant", async () => {
    expect(
      (await request("POST", "/businesses", { name: "X", type: "coiffure" }))
        .status,
    ).toBe(400);
  });
});

describe("lecture et modification", () => {
  test.each([UNKNOWN_ID, "pas-un-id"])(
    "répond 404 pour un autre commerce : %s",
    async (id) => {
      const { token } = await signup();
      for (const path of ["", "/shops", "/categories", "/users"]) {
        const { status, body } = await request(
          "GET",
          `/businesses/${id}${path}`,
          undefined,
          token,
        );
        expect(status).toBe(404);
        expect(body.error.code).toBe("BUSINESS_NOT_FOUND");
      }
    },
  );

  test("ne modifie que les champs envoyés", async () => {
    const { businessId, token } = await signup("epicerie");
    const path = `/businesses/${businessId}`;
    await request("PATCH", path, { contact: { phone: "0102030405" } }, token);
    const { status, body } = await request(
      "PATCH",
      path,
      {
        name: "Après",
        contact: { email: "contact@exemple.fr" },
        settings: { invoicePrefix: "FA" },
        address: { street: "1 rue A", postalCode: "69000", city: "Lyon" },
      },
      token,
    );

    expect(status).toBe(200);
    expect(body).toMatchObject({
      name: "Après",
      contact: { phone: "0102030405", email: "contact@exemple.fr" },
      settings: { defaultVatRate: 550, invoicePrefix: "FA", quotePrefix: "D" },
      address: { city: "Lyon", country: "FR" },
    });
    expect((await request("GET", path, undefined, token)).body).toEqual(body);
  });

  test.each([{ type: "tatoueur" }, { currency: "USD" }, { modules: [] }])(
    "refuse de modifier %o",
    async (input) => {
      const { businessId, token } = await signup();
      expect(
        (await request("PATCH", `/businesses/${businessId}`, input, token))
          .status,
      ).toBe(400);
    },
  );

  test.each(["employe", "comptable"])(
    "un %s lit le commerce mais ne le modifie pas",
    async (role) => {
      const owner = await signup();
      const { token } = await addUser(owner, role);
      const path = `/businesses/${owner.businessId}`;

      expect((await request("GET", path, undefined, token)).status).toBe(200);
      for (const [target, body] of [
        [path, { name: "Piraté" }],
        [`${path}/modules`, { devis: true }],
      ] as const) {
        const { status, body: error } = await request(
          "PATCH",
          target,
          body,
          token,
        );
        expect(status).toBe(403);
        expect(error.error.code).toBe("FORBIDDEN");
      }
    },
  );
});

describe("modules", () => {
  test("active et désactive sans toucher aux autres", async () => {
    const { businessId, token } = await signup("epicerie");
    const { status, body } = await request(
      "PATCH",
      `/businesses/${businessId}/modules`,
      { devis: true, stock: false },
      token,
    );

    expect(status).toBe(200);
    expect([...body.modules].sort()).toEqual([
      "caisse",
      "catalogue",
      "devis",
      "factures",
      "fournisseurs",
    ]);
  });

  test("ne perd aucune modification simultanée", async () => {
    const { businessId, token } = await signup("epicerie");
    await Promise.all(
      ["devis", "clients", "fidelite", "statistiques"].map((module) =>
        request(
          "PATCH",
          `/businesses/${businessId}/modules`,
          { [module]: true },
          token,
        ),
      ),
    );

    const { body } = await request(
      "GET",
      `/businesses/${businessId}`,
      undefined,
      token,
    );
    expect(body.modules).toHaveLength(9);
  });

  test("bloque les routes d'un module désactivé, pour ce commerce seulement", async () => {
    const owner = await signup();
    const other = await signup();
    const categories = (member: typeof owner) =>
      request(
        "GET",
        `/businesses/${member.businessId}/categories`,
        undefined,
        member.token,
      );
    await request(
      "PATCH",
      `/businesses/${owner.businessId}/modules`,
      { catalogue: false },
      owner.token,
    );

    const blocked = await categories(owner);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("MODULE_DISABLED");
    expect((await categories(other)).status).toBe(200);

    await request(
      "PATCH",
      `/businesses/${owner.businessId}/modules`,
      { catalogue: true },
      owner.token,
    );
    expect((await categories(owner)).status).toBe(200);
  });

  test.each([{ inconnu: true }, { devis: "oui" }])(
    "refuse %o",
    async (input) => {
      const { businessId, token } = await signup();
      expect(
        (
          await request(
            "PATCH",
            `/businesses/${businessId}/modules`,
            input,
            token,
          )
        ).status,
      ).toBe(400);
    },
  );
});
