import { categoriesFeature } from "./catalogue/index.js";
import type { Feature } from "./feature.js";
import { shopsFeature } from "./shops/index.js";
import { usersFeature } from "./users/index.js";

/** Registre : ajouter une feature ici suffit à la monter dans l'application. */
export const features: Feature[] = [
  shopsFeature,
  usersFeature,
  categoriesFeature,
];

export const businessCreatedHooks = (list: Feature[]) =>
  list.flatMap((feature) => feature.onBusinessCreated ?? []);
