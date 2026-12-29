import "server-only";

import { redirect } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { MissingItem } from "@/components/company-comms/parts";
import { audienceSummary } from "@/components/content/audience-text";
import { FileList } from "@/components/content/file-list";
import { PostDetailActions } from "@/components/content/post-detail-actions";
import { PostForm, type PostEntry } from "@/components/content/post-form";
import { PostList } from "@/components/content/post-list";
import { readPostFilters, toRow } from "@/components/content/post-pages";
import { TextByLanguage } from "@/components/content/text-by-language";
import { PanelNoAccess } from "@/components/panel/panel-no-access";
import { FixedTimeZone } from "@/components/team/local-date-time";
import { LoadFailed } from "@/components/time/page-parts";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { opsAccess, opsPages } from "@/config/company-ops";
import { missingPermissions, PERMISSION_LABEL_KEYS } from "@/config/company-panel";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { firstParam, isObjectId, listHref, pageCount, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { isRecent, policyRights, policyRoleCodes } from "@/lib/company-policies/policies";
import { summary } from "@/lib/content/html";
import { CONTENT_LANGS, pickLang } from "@/lib/content/languages";
import type { Post } from "@/lib/content/posts";
import { formatDayTime } from "@/lib/time/format";
import { loadCompanyRoles } from "@/server/company-policies";
import { cleanLangHtml, fileLinks, findPost, loadPolicyTemplates, loadPostPage } from "@/server/content";
import { opsPage, type OpsPage } from "@/server/ops/page";

import { MarkPolicyRead, PolicyReadingList, PolicyViewTabs } from "./reading-list";

/*
 * Policies in the Company and Site panels (inventory-company-ops §4.4, inventory-admin-comms §5).
 * The company owner, and staff with a policy list key, manage what the company wrote ("Our
 * policies": the Admin list and form in the company's own words); everyone reads what was sent to
 * them ("Sent to me"). Site management only reads.
 */

type Panel = "company" | "site";
const listId = (panel: Panel) => (panel === "site" ? "sitePolicies" : "companyPolicies");

function backTo(page: OpsPage, query: SearchParams) {
  const list = localizePath(page.lang, opsPages[listId(page.panel)].path);
  return { list, href: safeReturnPath(firstParam(query.from), list) };
}

function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <AreaLink href={href} icon="back" variant="secondary" size="md">
      {label}
    </AreaLink>
  );
}

export async function PoliciesPage({ panel, searchParams }: { panel: Panel; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(listId(panel));
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t, locale } = await getI18n();
  const query = await searchParams;
  const filters = readPostFilters(query);
  const can = policyRights(page.viewer, page.panel);
  const view = can.manage && firstParam(query.view) !== "assigned" ? "created" : "assigned";
  const tab = view === "assigned" && can.manage ? "assigned" : "";
  const here = listHref(page.base, { ...filters, view: tab });
  const title = t("companyPolicies.pages.policies");
  const header = (
    <PageHeader
      title={title}
      description={page.panel === "site" ? t("companyPolicies.siteIntro") : view === "created" ? t("companyPolicies.intro") : t("companyPolicies.assignedIntro")}
      action={
        can.add && view === "created" ? (
          <AreaLink href={`${page.base}/new?from=${encodeURIComponent(here)}`} icon="add">
            {t("content.kinds.policies.add")}
          </AreaLink>
        ) : null
      }
    />
  );
  const tabs = can.manage ? <PolicyViewTabs view={view} /> : null;

  // Managing without `policy_List`: the server refuses the list (with a 500), so it is not asked.
  if (view === "created" && !can.list) {
    const key = PERMISSION_LABEL_KEYS.policy_List;
    return (
      <div className="flex flex-col gap-6">
        {header}
        {tabs}
        <Notice>{t("companyPolicies.listNeedsKey", { permission: key ? t(key) : "policy_List" })}</Notice>
      </div>
    );
  }

  const reading = { ...filters, audience: "" as const, status: "" as const };
  const data = await loadPostPage("policies", view === "assigned" ? reading : filters, view);
  if (!data.ok) return <LoadFailed title={title} message={errorText(data.error, t)} />;
  if (data.rows.length === 0 && filters.page > 1 && data.meta.total > 0) {
    redirect(listHref(page.base, { ...(view === "assigned" ? reading : filters), view: tab, page: pageCount(data.meta.total, filters.limit) }));
  }
  return (
    <div className="flex flex-col gap-6">
      {header}
      {tabs}
      {view === "created" ? (
        <FixedTimeZone zone={page.zone}>
          <PostList
            kind="policies"
            rows={data.rows.map((post) => toRow(post, locale))}
            meta={data.meta}
            filters={filters}
            base={page.base}
            here={here}
            canEdit={can.edit}
            canDelete={can.remove}
            canStatus={can.status}
            scope="company"
            confirmHide
          />
        </FixedTimeZone>
      ) : (
        <PolicyReadingList
          rows={data.rows.map((post) => ({
            id: post.id,
            title: pickLang(post.title, locale).trim(),
            summary: summary(pickLang(post.description, locale)),
            createdAt: post.createdAt,
            updatedAt: post.updatedAt,
            by: post.createdBy,
            recent: isRecent(post),
          }))}
          total={data.meta.total}
          totalPages={pageCount(data.meta.total, data.meta.limit)}
          filters={reading}
          base={page.base}
          zone={page.zone}
          view={tab}
          userId={page.me.id}
          site={page.panel === "site"}
        />
      )}
    </div>
  );
}

export async function NewPolicyPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const page = await opsPage("companyPolicyNew");
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  if (!policyRights(page.viewer, page.panel).add) return <PanelNoAccess panel={page.panel} missing={missingPermissions(page.viewer, opsAccess.policies)} />;
  const { t } = await getI18n();
  const back = backTo(page, await searchParams);
  const [roles, templates] = await Promise.all([loadCompanyRoles(), loadPolicyTemplates()]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("content.kinds.policies.addTitle")} description={t("companyPolicies.newIntro")} action={<BackLink href={back.href} label={t("companyPolicies.pages.policies")} />} />
      <PostForm kind="policies" roles={roles.ok ? roles.value : null} templates={templates.ok ? templates.value : null} backHref={back.href} scope="company" />
    </div>
  );
}

/** The policy from the list it belongs to: what the company wrote, or what was sent to the viewer. */
async function loadOne(page: OpsPage, id: string, view: string) {
  if (!isObjectId(id)) return { ok: true as const, value: null, created: false };
  if (policyRights(page.viewer, page.panel).list && view !== "assigned") {
    const created = await findPost("policies", id, "created");
    if (!created.ok) return { ...created, created: true };
    if (created.value) return { ok: true as const, value: created.value, created: true };
  }
  const assigned = await findPost("policies", id, "assigned");
  return assigned.ok ? { ok: true as const, value: assigned.value, created: false } : { ...assigned, created: false };
}

export async function PolicyPage({ panel, params, searchParams }: { panel: Panel; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage(listId(panel));
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const { t, locale, intlLocale } = await getI18n();
  const { id } = await params;
  const query = await searchParams;
  const back = backTo(page, query);
  const backLink = <BackLink href={back.href} label={t("companyPolicies.pages.policies")} />;
  const loaded = await loadOne(page, id, firstParam(query.view));
  if (!loaded.ok) return <LoadFailed title={t("companyPolicies.pages.policies")} message={errorText(loaded.error, t)} action={backLink} />;
  if (!loaded.value) return <MissingItem title={t("companyPolicies.pages.policies")} action={backLink} text={t("content.kinds.policies.notFound")} />;
  const post = loaded.value;
  const can = policyRights(page.viewer, page.panel);
  const name = pickLang(post.title, locale) || t("content.list.untitled");
  const here = `${back.list}/${post.id}?from=${encodeURIComponent(back.href)}`;
  const text = (
    <Section title={t("content.details.text")}>
      <TextByLanguage titles={post.title} html={cleanLangHtml(post.description)} langs={CONTENT_LANGS} />
    </Section>
  );

  if (!loaded.created) {
    const sent = formatDayTime(post.createdAt, intlLocale, page.zone);
    const changed = post.updatedAt && post.updatedAt !== post.createdAt ? formatDayTime(post.updatedAt, intlLocale, page.zone) : "";
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={name} action={backLink} />
        <MarkPolicyRead userId={page.me.id} id={post.id} createdAt={post.createdAt} updatedAt={post.updatedAt} />
        <div className="flex max-w-4xl flex-col gap-6">
          <div className="flex flex-col gap-1 text-body text-fg-muted">
            <p>{post.createdBy ? t("companyPolicies.details.sentBy", { name: post.createdBy, date: sent }) : t("companyPolicies.details.sentOn", { date: sent })}</p>
            {changed && changed !== sent ? <p>{t("companyPolicies.details.changedOn", { date: changed })}</p> : null}
          </div>
          {text}
          <PolicyFiles post={post} label={t("content.details.files")} />
        </div>
      </div>
    );
  }

  const who = audienceSummary(t, intlLocale, post.audience, post.owner, post.roles, "company");
  const template = post.template ? pickLang(post.template.title, locale) : "";
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={name}
        action={
          <div className="flex flex-wrap gap-3">
            {backLink}
            {can.edit ? (
              <AreaLink href={`${back.list}/${post.id}/edit?from=${encodeURIComponent(here)}`} icon="edit" size="md">
                {t("content.details.edit")}
              </AreaLink>
            ) : null}
          </div>
        }
      />
      <div className="flex max-w-4xl flex-col gap-6">
        <Section title={t("content.details.title")}>
          <DetailList
            empty={t("content.details.none")}
            items={[
              { label: t("content.details.audience"), value: who.detail ? `${who.kind}: ${who.detail}` : who.kind },
              { label: t("content.details.template"), value: template },
              { label: t("content.details.created"), value: formatDayTime(post.createdAt, intlLocale, page.zone) },
              { label: t("content.details.updated"), value: formatDayTime(post.updatedAt, intlLocale, page.zone) },
              { label: t("content.details.createdBy"), value: post.createdBy },
            ]}
          />
          <PostDetailActions kind="policies" id={post.id} name={name} active={post.active} canStatus={can.status} canDelete={can.remove} backHref={back.href} confirmHide />
        </Section>
        {text}
        <PolicyFiles post={post} label={t("content.details.files")} />
      </div>
    </div>
  );
}

/** Files of policies the Admin or the old portal added (the policy form has no attachments). */
function PolicyFiles({ post, label }: { post: Post; label: string }) {
  const files = fileLinks(post.files);
  if (files.length === 0) return null;
  return (
    <Section title={label}>
      <FileList files={files} />
    </Section>
  );
}

export async function EditPolicyPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await opsPage("companyPolicies");
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const can = policyRights(page.viewer, page.panel);
  if (!can.edit || !can.list) {
    const missing = [...missingPermissions(page.viewer, can.manage ? opsAccess.policyEdit : opsAccess.policies), ...(can.manage && !can.list ? ["policy_List"] : [])];
    return <PanelNoAccess panel={page.panel} missing={missing} />;
  }
  const { t } = await getI18n();
  const { id } = await params;
  const back = backTo(page, await searchParams);
  const backLink = <BackLink href={back.href} label={t("companyPolicies.pages.policies")} />;
  const [loaded, roles] = await Promise.all([isObjectId(id) ? findPost("policies", id, "created") : Promise.resolve({ ok: true as const, value: null }), loadCompanyRoles()]);
  if (!loaded.ok) return <LoadFailed title={t("content.kinds.policies.editTitle")} message={errorText(loaded.error, t)} action={backLink} />;
  if (!loaded.value) return <MissingItem title={t("content.kinds.policies.editTitle")} action={backLink} text={t("content.kinds.policies.notFound")} />;
  const post = loaded.value;
  const entry: PostEntry = {
    id: post.id,
    audience: { audience: post.audience ?? "", owner: false, roles: policyRoleCodes(post.roles, post.roleIds, roles.ok ? roles.value : []) },
    title: post.title,
    description: post.description,
    files: [],
    template: post.template,
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("content.kinds.policies.editTitle")} action={backLink} />
      {roles.ok ? null : <Notice kind="error">{t("companyComms.audience.rolesFailed")}</Notice>}
      <PostForm kind="policies" entry={entry} roles={roles.ok ? roles.value : null} backHref={back.href} scope="company" />
    </div>
  );
}
