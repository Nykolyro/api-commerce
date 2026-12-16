export const MODULES = [
  "catalogue",
  "stock",
  "caisse",
  "clients",
  "rendezvous",
  "devis",
  "factures",
  "fournisseurs",
  "fidelite",
  "statistiques",
] as const;

export type ModuleName = (typeof MODULES)[number];
