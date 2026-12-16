import mongoose from "mongoose";
import { describe, expect, test } from "vitest";
import { createApp } from "../../app.js";
import { apiClient } from "../../testing/api.js";
import { useDatabase } from "../../testing/database.js";
import { features } from "../index.js";

useDatabase();
const { request, createBusiness } = apiClient();
const UNKNOWN_ID = "0123456789abcdef01234567";

test("GET /business-types liste les 4 métiers", async () => {
  const { status, body } = await request("GET", "/business-types");

  expect(status).toBe(200);
  expect(body.data.map((preset: { type: string }) => preset.type)).toEqual([
    "coiffure",
    "esthetique",
    "tatoueur",
    "epicerie",
  ]);
});

describe("création", () => {
  test("copie les réglages du preset : une épicerie et un tatoueur diffèrent", async () => {
    const grocery = await createBusiness("epicerie");
    const tattooist = await createBusiness("tatoueur");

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
  });

  test("crée les catégories par défaut du métier", async () => {
    const { id } = await createBusiness("tatoueur");
    const { body } = await request("GET", `/businesses/${id}/categories`);

    expect(
      body.data.map((category: { name: string }) => category.name),
    ).toEqual(["Piercings", "Retouches", "Tatouages"]);
  });

  test("n'enregistre rien si les données par défaut échouent", async () => {
    const failing = {
      ...features[0]!,
      onBusinessCreated: () => Promise.reject(new Error("échec")),
    };
    const api = apiClient(createApp({ features: [...features, failing] }));
    const count = () =>
      Promise.all(
        ["businesses", "categories"].map((name) =>
          mongoose.connection.collection(name).countDocuments(),
        ),
      );

    const before = await count();
    const { status } = await api.request("POST", "/businesses", {
      name: "Raté",
      type: "coiffure",
    });

    expect(status).toBe(500);
    expect(await count()).toEqual(before);
  });

  test.each([
    [{ name: "X", type: "boulangerie" }],
    [{ name: " ", type: "coiffure" }],
    [{ type: "coiffure" }],
    [{ name: "X", type: "coiffure", siret: "123" }],
    [{ name: "X", type: "coiffure", modules: ["devis"] }],
    [{ name: "X", type: "coiffure", settings: { defaultVatRate: 5.5 } }],
  ])("refuse %o", async (input) => {
    const { status, body } = await request("POST", "/businesses", input);

    expect(status).toBe(400);
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });
});

describe("lecture et modification", () => {
  test.each([UNKNOWN_ID, "pas-un-id"])("répond 404 pour %s", async (id) => {
    for (const path of ["", "/shops", "/categories"]) {
      const { status, body } = await request("GET", `/businesses/${id}${path}`);
      expect(status).toBe(404);
      expect(body.error.code).toBe("BUSINESS_NOT_FOUND");
    }
  });

  test("ne modifie que les champs envoyés", async () => {
    const { id } = await createBusiness("epicerie", "Avant");
    await request("PATCH", `/businesses/${id}`, {
      contact: { phone: "0102030405" },
    });
    const { status, body } = await request("PATCH", `/businesses/${id}`, {
      name: "Après",
      contact: { email: "contact@exemple.fr" },
      settings: { invoicePrefix: "FA" },
      address: { street: "1 rue A", postalCode: "69000", city: "Lyon" },
    });

    expect(status).toBe(200);
    expect(body).toMatchObject({
      name: "Après",
      contact: { phone: "0102030405", email: "contact@exemple.fr" },
      settings: { defaultVatRate: 550, invoicePrefix: "FA", quotePrefix: "D" },
      address: { city: "Lyon", country: "FR" },
    });
    expect((await request("GET", `/businesses/${id}`)).body).toEqual(body);
  });

  test.each([{ type: "tatoueur" }, { currency: "USD" }, { modules: [] }])(
    "refuse de modifier %o",
    async (input) => {
      const { id } = await createBusiness();
      expect((await request("PATCH", `/businesses/${id}`, input)).status).toBe(
        400,
      );
    },
  );
});

describe("modules", () => {
  test("active et désactive sans toucher aux autres", async () => {
    const { id } = await createBusiness("epicerie");
    const { status, body } = await request(
      "PATCH",
      `/businesses/${id}/modules`,
      { devis: true, stock: false },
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
    const { id } = await createBusiness("epicerie");
    await Promise.all(
      ["devis", "clients", "fidelite", "statistiques"].map((module) =>
        request("PATCH", `/businesses/${id}/modules`, { [module]: true }),
      ),
    );

    const { body } = await request("GET", `/businesses/${id}`);
    expect(body.modules).toHaveLength(9);
  });

  test("bloque les routes d'un module désactivé, pour ce commerce seulement", async () => {
    const { id } = await createBusiness();
    const other = await createBusiness();
    await request("PATCH", `/businesses/${id}/modules`, { catalogue: false });

    const blocked = await request("GET", `/businesses/${id}/categories`);
    expect(blocked.status).toBe(403);
    expect(blocked.body.error.code).toBe("MODULE_DISABLED");
    expect(
      (await request("GET", `/businesses/${other.id}/categories`)).status,
    ).toBe(200);

    await request("PATCH", `/businesses/${id}/modules`, { catalogue: true });
    expect((await request("GET", `/businesses/${id}/categories`)).status).toBe(
      200,
    );
  });

  test.each([{ inconnu: true }, { devis: "oui" }])(
    "refuse %o",
    async (input) => {
      const { id } = await createBusiness();
      expect(
        (await request("PATCH", `/businesses/${id}/modules`, input)).status,
      ).toBe(400);
    },
  );
});
