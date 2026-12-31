export type PaginationOptions = {
  page?: string | number;
  limit?: string | number;
  sortBy?: string;
  sortOrder?: string;
};

export type PaginationResult = {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
};

export const MAX_PAGE_LIMIT = 100;

const toPositiveInt = (value: unknown, fallback: number): number => {
  const n = Number(value);
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback;
};

/**
 * Coercion lives here, not in validate(): Express 5 exposes req.query as a
 * getter, so the validation middleware intentionally does not write parsed
 * values back onto the request.
 */
export const calculatePagination = (
  options: PaginationOptions,
  sortableFields: readonly string[],
  defaultSortBy = "createdAt",
): PaginationResult => {
  const page = toPositiveInt(options.page, 1);
  const limit = Math.min(toPositiveInt(options.limit, 10), MAX_PAGE_LIMIT);
  const sortBy =
    options.sortBy && sortableFields.includes(options.sortBy)
      ? options.sortBy
      : defaultSortBy;
  const sortOrder = options.sortOrder === "asc" ? "asc" : "desc";
  return { page, limit, skip: (page - 1) * limit, sortBy, sortOrder };
};
