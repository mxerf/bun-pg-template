import { z } from "zod";

export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationQuery = z.infer<typeof paginationQuery>;

export function parsePagination(query: PaginationQuery) {
  const { page, perPage } = query;
  return {
    limit: perPage,
    offset: (page - 1) * perPage,
  };
}

export function paginatedResponse<T>(
  data: T[],
  total: number,
  query: PaginationQuery,
) {
  const { page, perPage } = query;
  return {
    data,
    meta: {
      total,
      page,
      perPage,
      pageCount: Math.ceil(total / perPage),
    },
  };
}
