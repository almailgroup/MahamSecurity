import "server-only";

import { redirect } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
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
import { commsPages, type CommsKey, type CommsPageId } from "@/config/company-comms";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import type { MessageKey } from "@/i18n/types";
import { errorText } from "@/lib/action-result";
import { firstParam, isObjectId, listHref, pageCount, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { roleCodesFromList } from "@/lib/content/audience";
import { summary } from "@/lib/content/html";
import { CONTENT_LANGS, pickLang } from "@/lib/content/languages";
import { formatDayTime } from "@/lib/time/format";
import { cleanLangHtml, fileLinks, findPost, loadPostPage, loadRoleTemplates } from "@/server/content";
import { commsPage, type CommsPage } from "@/server/company-comms/page";

import { MissingItem } from "./parts";
import { AssignedPosts, PostViewTabs } from "./posts";

/*
 * News and announcements in the Company and Site panels (inventory-company-ops §7.1). The company
 * owner, and staff with the list key, manage what the company sends ("Sent by us", the Admin list
 * and form in the company's own words); everyone reads what was sent to them ("Sent to us").
 * Site management only reads.
 */

type Kind = "news" | "announcements";
type ListId = "companyNews" | "siteNews" | "companyAnnouncements" | "siteAnnouncements";

const kindOf = (id: CommsPageId): Kind => (id.toLowerCase().includes("announcement") ? "announcements" : "news");

const keys: Record<Kind, { manage: CommsKey; add: CommsKey; edit: CommsKey; remove: CommsKey; status: CommsKey }> = {
  news: { manage: "newsManage", add: "newsAdd", edit: "newsEdit", remove: "newsDelete", status: "newsStatus" },
  announcements: { manage: "announcementsManage", add: "announcementAdd", edit: "announcementEdit", remove: "announcementDelete", status: "announcementStatus" },
};

const listPage = (panel: "company" | "site", kind: Kind): CommsPageId =>
  panel === "site" ? (kind === "news" ? "siteNews" : "siteAnnouncements") : kind === "news" ? "companyNews" : "companyAnnouncements";

function abilities(page: CommsPage, kind: Kind) {
  const company = page.panel === "company";
  return {
    manage: company && page.can(keys[kind].manage),
    add: company && page.can(keys[kind].add),
    edit: company && page.can(keys[kind].edit),
    remove: company && page.can(keys[kind].remove),
    status: company && page.can(keys[kind].status),
  };
}

export async function PostsPage({ id, searchParams }: { id: ListId; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const kind = kindOf(id);
  const { t, locale } = await getI18n();
  const query = await searchParams;
  const filters = readPostFilters(query);
  const can = abilities(page, kind);
  const view = can.manage && firstParam(query.view) !== "assigned" ? "created" : "assigned";
  const here = listHref(page.base, { ...filters, view: view === "assigned" && can.manage ? "assigned" : "" });
  const title = t(`companyComms.pages.${kind}` as MessageKey);
  const header = (
    <PageHeader
      title={title}
      description={t(`companyComms.posts.${kind}.${page.panel === "site" ? "siteIntro" : view === "created" ? "intro" : "assignedIntro"}` as MessageKey)}
      action={
        can.add && view === "created" ? (
          <AreaLink href={`${page.base}/new?from=${encodeURIComponent(here)}`} icon="add">
            {t(`content.kinds.${kind}.add`)}
          </AreaLink>
        ) : null
      }
    />
  );

  const data = await loadPostPage(kind, view === "assigned" ? { ...filters, audience: "", status: "" } : filters, view);
  if (!data.ok) return <LoadFailed title={title} message={errorText(data.error, t)} />;
  if (data.rows.length === 0 && filters.page > 1 && data.meta.total > 0) {
    redirect(listHref(page.base, { ...filters, view: view === "assigned" && can.manage ? "assigned" : "", page: pageCount(data.meta.total, filters.limit) }));
  }
  return (
    <div className="flex flex-col gap-6">
      {header}
      {can.manage ? <PostViewTabs kind={kind} view={view} /> : null}
      {view === "created" ? (
        <FixedTimeZone zone={page.zone}>
          <PostList
            kind={kind}
            rows={data.rows.map((post) => toRow(post, locale))}
            meta={data.meta}
            filters={filters}
            base={page.base}
            here={here}
            canEdit={can.edit}
            canDelete={can.remove}
            canStatus={can.status}
            scope="company"
          />
        </FixedTimeZone>
      ) : (
        <AssignedPosts
          kind={kind}
          rows={data.rows.map((post) => ({
            id: post.id,
            title: pickLang(post.title, locale).trim(),
            summary: summary(pickLang(post.description, locale)),
            createdAt: post.createdAt,
            by: post.createdBy,
          }))}
          total={data.meta.total}
          totalPages={pageCount(data.meta.total, data.meta.limit)}
          filters={filters}
          base={page.base}
          zone={page.zone}
          view={can.manage ? "assigned" : ""}
        />
      )}
    </div>
  );
}

function backTo(page: CommsPage, kind: Kind, query: SearchParams) {
  const list = localizePath(page.lang, commsPages[listPage(page.panel, kind)].path);
  return { list, href: safeReturnPath(firstParam(query.from), list) };
}

export async function NewPostPage({ id, searchParams }: { id: "companyNewsNew" | "companyAnnouncementNew"; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const kind = kindOf(id);
  const { t } = await getI18n();
  const back = backTo(page, kind, await searchParams);
  const roles = await loadRoleTemplates();
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t(`content.kinds.${kind}.addTitle`)}
        description={t(`companyComms.posts.${kind}.intro` as MessageKey)}
        action={
          <AreaLink href={back.href} icon="back" variant="secondary" size="md">
            {t(`companyComms.pages.${kind}` as MessageKey)}
          </AreaLink>
        }
      />
      <PostForm kind={kind} roles={roles.ok ? roles.value : null} backHref={back.href} scope="company" />
    </div>
  );
}

/** The item from the list it belongs to: what the company sent, or what was sent to the viewer. */
async function loadOne(page: CommsPage, kind: Kind, id: string, view: string) {
  if (!isObjectId(id)) return { ok: true as const, value: null, created: false };
  const can = abilities(page, kind);
  if (can.manage && view !== "assigned") {
    const created = await findPost(kind, id, "created");
    if (!created.ok) return { ...created, created: true };
    if (created.value) return { ok: true as const, value: created.value, created: true };
  }
  const assigned = await findPost(kind, id, "assigned");
  return assigned.ok ? { ok: true as const, value: assigned.value, created: false } : { ...assigned, created: false };
}

export async function PostPage({ id, params, searchParams }: { id: ListId; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const kind = kindOf(id);
  const { t, locale, intlLocale } = await getI18n();
  const { id: postId } = await params;
  const query = await searchParams;
  const back = backTo(page, kind, query);
  const backLink = (
    <AreaLink href={back.href} icon="back" variant="secondary" size="md">
      {t(`companyComms.pages.${kind}` as MessageKey)}
    </AreaLink>
  );
  const loaded = await loadOne(page, kind, postId, firstParam(query.view));
  if (!loaded.ok) return <LoadFailed title={t(`companyComms.pages.${kind}` as MessageKey)} message={errorText(loaded.error, t)} action={backLink} />;
  if (!loaded.value) return <MissingItem title={t(`companyComms.pages.${kind}` as MessageKey)} action={backLink} text={t(`content.kinds.${kind}.notFound`)} />;
  const post = loaded.value;
  const can = abilities(page, kind);
  const name = pickLang(post.title, locale) || t("content.list.untitled");
  const html = cleanLangHtml(post.description);
  const here = `${back.list}/${post.id}?from=${encodeURIComponent(back.href)}`;
  const who = audienceSummary(t, intlLocale, post.audience, post.owner, post.roles, "company");
  const files = fileLinks(post.files);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={name}
        action={
          <div className="flex flex-wrap gap-3">
            {backLink}
            {loaded.created && can.edit ? (
              <AreaLink href={`${back.list}/${post.id}/edit?from=${encodeURIComponent(here)}`} icon="edit" size="md">
                {t("content.details.edit")}
              </AreaLink>
            ) : null}
          </div>
        }
      />
      <div className="flex max-w-4xl flex-col gap-6">
        {loaded.created ? (
          <Section title={t("content.details.title")}>
            <DetailList
              empty={t("content.details.none")}
              items={[
                { label: t("content.details.audience"), value: who.detail ? `${who.kind}: ${who.detail}` : who.kind },
                { label: t("content.details.created"), value: formatDayTime(post.createdAt, intlLocale, page.zone) },
                { label: t("content.details.updated"), value: formatDayTime(post.updatedAt, intlLocale, page.zone) },
                { label: t("content.details.createdBy"), value: post.createdBy },
              ]}
            />
            <PostDetailActions kind={kind} id={post.id} name={name} active={post.active} canStatus={can.status} canDelete={can.remove} backHref={back.href} />
          </Section>
        ) : (
          <p className="text-body text-fg-muted">
            {post.createdBy ? t("companyComms.posts.sentBy", { name: post.createdBy, date: formatDayTime(post.createdAt, intlLocale, page.zone) }) : formatDayTime(post.createdAt, intlLocale, page.zone)}
          </p>
        )}
        <Section title={t("content.details.text")}>
          <TextByLanguage titles={post.title} html={html} langs={CONTENT_LANGS} />
        </Section>
        {files.length > 0 ? (
          <Section title={t("content.details.files")}>
            <FileList files={files} />
          </Section>
        ) : null}
      </div>
    </div>
  );
}

export async function EditPostPage({ id, params, searchParams }: { id: "companyNews" | "companyAnnouncements"; params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  const page = await commsPage(id);
  if (!page.allowed) return <PanelNoAccess panel={page.panel} missing={page.missing} />;
  const kind = kindOf(id);
  const can = abilities(page, kind);
  if (!can.edit) return <PanelNoAccess panel={page.panel} missing={[]} />;
  const { t } = await getI18n();
  const { id: postId } = await params;
  const back = backTo(page, kind, await searchParams);
  const backLink = (
    <AreaLink href={back.href} icon="back" variant="secondary" size="md">
      {t(`companyComms.pages.${kind}` as MessageKey)}
    </AreaLink>
  );
  const [loaded, roles] = await Promise.all([isObjectId(postId) ? findPost(kind, postId, "created") : Promise.resolve({ ok: true as const, value: null }), loadRoleTemplates()]);
  if (!loaded.ok) return <LoadFailed title={t(`content.kinds.${kind}.editTitle`)} message={errorText(loaded.error, t)} action={backLink} />;
  if (!loaded.value) return <MissingItem title={t(`content.kinds.${kind}.editTitle`)} action={backLink} text={t(`content.kinds.${kind}.notFound`)} />;
  const post = loaded.value;
  const choices = roles.ok ? roles.value : [];
  const entry: PostEntry = {
    id: post.id,
    audience: { audience: post.audience ?? "", owner: false, roles: roleCodesFromList(post.roles, choices) },
    title: post.title,
    description: post.description,
    files: fileLinks(post.files),
    template: null,
  };
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t(`content.kinds.${kind}.editTitle`)} action={backLink} />
      {roles.ok ? null : <Notice kind="error">{t("companyComms.audience.rolesFailed")}</Notice>}
      <PostForm kind={kind} entry={entry} roles={roles.ok ? roles.value : null} backHref={back.href} scope="company" />
    </div>
  );
}
