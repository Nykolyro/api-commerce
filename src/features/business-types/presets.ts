import type { ModuleName } from "./modules.js";

export interface Preset {
  label: string;
  modules: readonly ModuleName[];
  itemKinds: readonly ("product" | "service")[];
  /** En centièmes de pour cent, pour rester en entiers : 2000 = 20 %, 550 = 5,5 %. */
  defaultVatRate: number;
  defaultCategories: readonly string[];
}

/** Ajouter un métier = ajouter une entrée ici. */
export const PRESETS = {
  coiffure: {
    label: "Coiffure",
    modules: [
      "catalogue",
      "caisse",
      "clients",
      "stock",
      "rendezvous",
      "factures",
      "fidelite",
    ],
    itemKinds: ["product", "service"],
    defaultVatRate: 2000,
    defaultCategories: ["Coupes", "Couleurs", "Soins", "Produits capillaires"],
  },
  esthetique: {
    label: "Salon d'esthétique",
    modules: [
      "catalogue",
      "caisse",
      "clients",
      "stock",
      "rendezvous",
      "factures",
      "fidelite",
    ],
    itemKinds: ["product", "service"],
    defaultVatRate: 2000,
    defaultCategories: [
      "Soins du visage",
      "Soins du corps",
      "Épilation",
      "Manucure",
      "Cosmétiques",
    ],
  },
  tatoueur: {
    label: "Tatoueur",
    modules: [
      "catalogue",
      "caisse",
      "clients",
      "rendezvous",
      "devis",
      "factures",
    ],
    itemKinds: ["service"],
    defaultVatRate: 2000,
    defaultCategories: ["Tatouages", "Retouches", "Piercings"],
  },
  epicerie: {
    label: "Épicerie",
    modules: ["catalogue", "stock", "caisse", "fournisseurs", "factures"],
    itemKinds: ["product"],
    defaultVatRate: 550,
    defaultCategories: [
      "Fruits et légumes",
      "Produits frais",
      "Épicerie salée",
      "Épicerie sucrée",
      "Boissons",
    ],
  },
} as const satisfies Record<string, Preset>;

export type BusinessType = keyof typeof PRESETS;

export const BUSINESS_TYPES = Object.keys(PRESETS) as [
  BusinessType,
  ...BusinessType[],
];

export const getPreset = (type: BusinessType): Preset => PRESETS[type];
