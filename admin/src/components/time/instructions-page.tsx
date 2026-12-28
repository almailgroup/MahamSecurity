import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import type { SearchParams } from "@/lib/companies/list";
import { instructionQuery, readInstructionFilters } from "@/lib/time/filters";
import { toInstruction } from "@/lib/time/model";
import { pageApi } from "@/server/api/client";
import { cleanHtml } from "@/server/sanitize";
import { loadSiteOptions } from "@/server/time/load";
import { timePage } from "@/server/time/page";

import { InstructionsView, type InstructionRow } from "./instructions";
import { listOf, LoadFailed } from "./page-parts";

/** GET /instruction/get-instruction. The server's HTML is cleaned here before it reaches the browser. */
export async function InstructionsPage({ id, searchParams }: { id: "companyInstructions" | "siteInstructions"; searchParams: Promise<SearchParams> }) {
  const page = await timePage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readInstructionFilters(await searchParams);
  const company = page.panel === "company";
  const [result, sites] = await Promise.all([
    pageApi<unknown>("/instruction/get-instruction", { query: instructionQuery({ ...filters, site: company ? filters.site : "" }) }),
    company ? loadSiteOptions() : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("time.pages.instructions")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (value): InstructionRow => {
    const row = toInstruction(value);
    return { id: row.id, title: row.title, site: row.site, html: cleanHtml(row.description) };
  });
  const staff = company && page.viewer.userType === 4;
  return (
    <InstructionsView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      sites={sites}
      site={company ? undefined : page.session.user.name}
      can={{
        add: page.can("instructionAdd"),
        edit: page.can("instructionEdit"),
        remove: page.can("instructionDelete"),
        // Staff with the edit or delete permission learn why the buttons are missing.
        staffNote: staff && (page.viewer.permissions.includes("instruction_update") || page.viewer.permissions.includes("instruction_delete")),
      }}
    />
  );
}
