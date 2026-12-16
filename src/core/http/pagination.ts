import { z } from "zod";

/**
 * Schéma de `?page=&limit=&sort=`. Le tri est limité aux champs autorisés ;
 * un `-` devant le champ donne l'ordre décroissant (ex. `?sort=-createdAt`).
 */
export function paginationSchema<const Field extends string>(
  sortableFields: readonly [Field, ...Field[]],
  defaultSort: Field | `-${Field}`,
) {
  const sortValues = sortableFields.flatMap((field) => [
    field,
    `-${field}` as const,
  ]);

  return z.object({
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sort: z.string().default(defaultSort).pipe(z.enum(sortValues)),
  });
}

export interface Pagination {
  page: number;
  limit: number;
}

export const toSkip = ({ page, limit }: Pagination): number =>
  (page - 1) * limit;

export const paginated = <T>(
  data: T[],
  total: number,
  { page, limit }: Pagination,
) => ({
  data,
  meta: { page, limit, total },
});
