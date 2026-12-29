import "server-only";

import { cache } from "react";

import { readCompanyRoles, type CompanyRole } from "@/lib/company-policies/policies";

import { pageApi } from "./api/client";
import type { Loaded } from "./companies";

/**
 * GET /role/role-templates for a company account: its own active staff roles (or the Admin's
 * templates while it has none), with their ids, so a saved policy's roles can be matched exactly.
 */
export const loadCompanyRoles = cache(async (): Promise<Loaded<CompanyRole[]>> => {
  const result = await pageApi<unknown>("/role/role-templates");
  if (!result.ok) return result;
  return { ok: true, value: readCompanyRoles(result.data) };
});
