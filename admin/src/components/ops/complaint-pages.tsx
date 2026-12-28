import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { opsPages } from "@/config/company-ops";
import { PageHeader } from "@/components/ui/page-header";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { isObjectId, type SearchParams } from "@/lib/companies/list";
import { assignChoices, canChangeOwn, complaintQuery, readComplaintFilters, toComplaint, toRoles } from "@/lib/ops/complaints";
import { pageApi } from "@/server/api/client";
import { loadSupervisorOptions } from "@/server/ops/load";
import { opsPage } from "@/server/ops/page";
import { loadSiteOptions } from "@/server/time/load";

import { ComplaintDetails, ComplaintForm, ComplaintsView } from "./complaints";
import { detailFrame, listOf, LoadFailed } from "./page-parts";

type ListId = "companyComplaints" | "siteComplaints";

/** GET /complain/get-complain (Company: by who filed it; Site: its own, or those given to it). */
export async function ComplaintsPage({ id, searchParams }: { id: ListId; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const filters = readComplaintFilters(await searchParams);
  const company = page.panel === "company";
  const owner = page.session.user.userType === 3;
  const [result, sites] = await Promise.all([
    pageApi<unknown>("/complain/get-complain", { query: complaintQuery(filters, page.panel, owner) }),
    company ? loadSiteOptions() : Promise.resolve(null),
  ]);
  if (!result.ok) return <LoadFailed title={t("ops.pages.complaints")} message={errorText(result.error, t)} />;
  const { rows, total, totalPages } = listOf(result.data, result.meta, filters, (row) => toComplaint(row, page.imageBase));
  return (
    <ComplaintsView
      rows={rows}
      total={total}
      totalPages={totalPages}
      filters={filters}
      base={page.base}
      zone={page.zone}
      sites={sites}
      panel={page.panel}
      owner={owner}
      site={company ? undefined : page.session.user.name}
      can={{ export: page.can("complaintExport"), file: page.can("complaintFile") }}
    />
  );
}

/** GET /complain/get-complain-one-details: the complaint, its history and what the viewer may do. */
export async function ComplaintDetailPage({ id, params, searchParams }: { id: ListId; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const { id: complaintId } = await params;
  const query = await searchParams;
  const frame = detailFrame(page, query, t("ops.complaints.detailTitle"), t("ops.complaints.back"));
  if (!isObjectId(complaintId)) return frame.notFound(t("ops.complaints.notFound"));
  if (!page.can("complaintView")) return <PanelNoAccess panel={page.panel} missing={["complaint_view_details"]} />;
  const result = await pageApi<unknown>("/complain/get-complain-one-details", { query: { complainId: complaintId } });
  if (!result.ok) {
    if (result.error.kind === "message") return frame.notFound(t("ops.complaints.notFound"));
    return <LoadFailed title={t("ops.complaints.detailTitle")} message={errorText(result.error, t)} action={frame.link} />;
  }
  const row = toComplaint(result.data, page.imageBase);
  if (!row.id) return frame.notFound(t("ops.complaints.notFound"));
  const assign = page.can("complaintReassign") && (row.canApprove || row.canReassign);
  const choices = assignChoices(row.filed);
  const [roles, supervisors, sites] = await Promise.all([
    assign ? pageApi<unknown>("/common/roles-list", { query: { module: "complain", listType: "assign" } }) : Promise.resolve(null),
    assign && choices.includes("supervisor") ? loadSupervisorOptions() : Promise.resolve(null),
    assign && choices.includes("site") ? loadSiteOptions() : Promise.resolve(null),
  ]);
  const own = page.panel === "site" && canChangeOwn(row, page.me);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={row.subject || t("ops.complaints.detailTitle")} description={row.number} action={frame.link} />
      <ComplaintDetails
        row={row}
        zone={page.zone}
        base={page.base}
        back={frame.back}
        roles={roles ? (roles.ok ? toRoles(roles.data).map((role) => ({ value: role.id, label: role.name })) : null) : []}
        supervisors={supervisors}
        sites={sites}
        can={{
          reply: page.can("complaintReply") && row.canReply,
          assign,
          edit: own && page.can("complaintFile"),
          remove: page.can("complaintDelete") && row.review === "pending" && (page.panel === "company" || own),
        }}
      />
    </div>
  );
}

/** Site management files a complaint, or changes its own while it waits for the owner. */
export async function ComplaintFormPage({ params, searchParams }: { params?: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(params ? "siteComplaints" : "siteComplaintNew");
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t } = await getI18n();
  const query = await searchParams;
  const list = localizePath(page.lang, opsPages.siteComplaints.path);
  const frame = detailFrame({ ...page, base: list }, query, t("ops.pages.complaintNew"), t("ops.complaints.back"));
  if (!page.can("complaintFile")) return <PanelNoAccess panel={page.panel} missing={[]} />;
  if (params) {
    const { id } = await params;
    if (!isObjectId(id)) return frame.notFound(t("ops.complaints.notFound"));
    const result = await pageApi<unknown>("/complain/get-complain-one-details", { query: { complainId: id } });
    const row = result.ok ? toComplaint(result.data, page.imageBase) : null;
    if (!row?.id) return frame.notFound(t("ops.complaints.notFound"));
    if (!canChangeOwn(row, page.me)) return frame.notFound(t("ops.complaints.lockedNow"));
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("ops.complaints.editTitle", { name: row.subject })} action={frame.link} />
        <ComplaintForm row={row} back={frame.back} list={list} />
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("ops.pages.complaintNew")} description={t("ops.complaints.formIntro")} action={frame.link} />
      <ComplaintForm row={null} back={frame.back} list={list} />
    </div>
  );
}
