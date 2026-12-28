import { searchPattern } from "@/lib/team/list-params";

import type { CategoryFilters } from "./assets";

/** GET /assets/categories: the server does not escape this search, so it is escaped here. */
export const categoryQuery = (filters: CategoryFilters) => ({
  page: filters.page,
  limit: filters.limit,
  search: filters.search ? searchPattern(filters.search) : undefined,
  isActive: filters.state === "active" ? 1 : filters.state === "off" ? 2 : undefined,
});
