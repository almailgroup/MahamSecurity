import "server-only";

import { Megaphone, Newspaper, ScrollText } from "lucide-react";
import { redirect } from "next/navigation";

import { AreaLink } from "@/components/companies/area-link";
import { DetailList } from "@/components/companies/detail-list";
import { RetryError } from "@/components/companies/retry-error";
import { NoAccess } from "@/components/shell/no-access";
import { EmptyState } from "@/components/ui/empty-state";
import { Notice } from "@/components/ui/notice";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { canAccess, type AccessRule, type Viewer } from "@/config/access";
import { announcementAccess, newsAccess, policyAccess } from "@/config/content-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { errorText } from "@/lib/action-result";
import { cleanSearch, firstParam, isObjectId, listHref, pageCount, readLimit, readPage, safeReturnPath, type SearchParams } from "@/lib/companies/list";
import { isAudience, roleCodesFromList } from "@/lib/content/audience";
import { summary } from "@/lib/content/html";
import { CONTENT_LANGS, pickLang } from "@/lib/content/languages";
import { postKinds, readPostStatus, type Post, type PostFilters, type PostKind } from "@/lib/content/posts";
import { requireAccess } from "@/server/auth";
import { cleanLangHtml, fileLinks, findPost, loadPolicyTemplates, loadPostPage, loadRoleTemplates } from "@/server/content";

import { PostDetailActions } from "./post-detail-actions";
import { PostForm, type PostEntry } from "./post-form";
import { PostList, type PostRow } from "./post-list";
import { TextByLanguage } from "./text-by-language";
import { audienceSummary } from "./audience-text";
import { FileList } from "./file-list";
import { LocalDateTime } from "@/components/team/local-date-time";

/*
 * The four pages of news, announcements and policies (list, add, details, edit), shared: each
 * route file only names its kind. Server Components.
 */

type Rules = { page: AccessRule; list: AccessRule; add: AccessRule; edit: AccessRule; remove: AccessRule; status: AccessRule };

const rules: Record<PostKind, Rules> = {
  news: { page: newsAccess.list, ...newsAccess },
  announcements: { page: announcementAccess.list, ...announcementAccess },
  policies: policyAccess,
};

const icons = { news: Newspaper, announcements: Megaphone, policies: ScrollText } as const;
const titleKeys = { news: "pages.news.title", announcements: "pages.announcements.title", policies: "pages.policies.title" } as const;

export function readPostFilters(params: SearchParams): PostFilters {
  const audience = firstParam(params.audience);
  return {
    search: cleanSearch(firstParam(params.search)),
    audience: isAudience(audience) ? audience : "",
    status: readPostStatus(firstParam(params.status)),
    page: readPage(firstParam(params.page)),
    limit: readLimit(firstParam(params.limit)),
  };
}

function can(viewer: Viewer, kind: PostKind) {
  const rule = rules[kind];
  return {
    list: canAccess(viewer, rule.list),
    add: canAccess(viewer, rule.add),
    edit: canAccess(viewer, rule.edit),
    remove: canAccess(viewer, rule.remove),
    status: canAccess(viewer, rule.status),
  };
}

export function toRow(post: Post, locale: string): PostRow {
  return {
    id: post.id,
    title: pickLang(post.title, locale).trim(),
    summary: summary(pickLang(post.description, locale)),
    audience: post.audience,
    owner: post.owner,
    roles: post.roles,
    active: post.active,
    createdAt: post.createdAt,
    template: post.template ? pickLang(post.template.title, locale) : "",
  };
}

/* ---------------------------------------------------------------------------------------------- */

export async function PostListPage({ kind, searchParams }: { kind: PostKind; searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(rules[kind].page);
  if (!access.allowed) return <NoAccess />;
  const filters = readPostFilters(await searchParams);
  const { t, locale } = await getI18n();
  const base = localizePath(locale, postKinds[kind].path);
  const allowed = can(access.viewer, kind);
  const here = listHref(base, { ...filters });

  const header = (
    <PageHeader
      title={t(titleKeys[kind])}
      description={t(`content.kinds.${kind}.intro`)}
      action={
        allowed.add ? (
          <AreaLink href={`${base}/new?from=${encodeURIComponent(here)}`} icon="add">
            {t(`content.kinds.${kind}.add`)}
          </AreaLink>
        ) : null
      }
    />
  );

  if (!allowed.list) {
    return (
      <>
        {header}
        <Notice>{t("content.errors.listNeedsKey")}</Notice>
      </>
    );
  }

  const data = await loadPostPage(kind, filters);
  if (data.ok && data.rows.length === 0 && filters.page > 1 && data.meta.total > 0) {
    redirect(listHref(base, { ...filters, page: pageCount(data.meta.total, filters.limit) }));
  }

  return (
    <>
      {header}
      {data.ok ? (
        <PostList
          kind={kind}
          rows={data.rows.map((post) => toRow(post, locale))}
          meta={data.meta}
          filters={filters}
          base={base}
          here={here}
          canEdit={allowed.edit}
          canDelete={allowed.remove}
          canStatus={allowed.status}
        />
      ) : (
        <RetryError>{errorText(data.error, t)}</RetryError>
      )}
    </>
  );
}

/* ---------------------------------------------------------------------------------------------- */

async function backLink(kind: PostKind, searchParams: Promise<SearchParams>) {
  const { t, locale } = await getI18n();
  const base = localizePath(locale, postKinds[kind].path);
  const href = safeReturnPath(firstParam((await searchParams).from), base);
  return {
    href,
    base,
    node: (
      <AreaLink href={href} icon="back" variant="ghost" size="md" className="mb-4 self-start">
        {t(titleKeys[kind])}
      </AreaLink>
    ),
  };
}

export async function NewPostPage({ kind, searchParams }: { kind: PostKind; searchParams: Promise<SearchParams> }) {
  const access = await requireAccess(rules[kind].add);
  if (!access.allowed) return <NoAccess />;
  const { t } = await getI18n();
  const back = await backLink(kind, searchParams);
  const [roles, templates] = await Promise.all([
    loadRoleTemplates(),
    postKinds[kind].template ? loadPolicyTemplates() : Promise.resolve(null),
  ]);

  return (
    <div className="flex flex-col">
      {back.node}
      <PageHeader title={t(`content.kinds.${kind}.addTitle`)} description={t(`content.kinds.${kind}.intro`)} />
      <PostForm
        kind={kind}
        roles={roles.ok ? roles.value : null}
        templates={templates ? (templates.ok ? templates.value : null) : undefined}
        backHref={back.href}
      />
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------- */

async function loadOne(kind: PostKind, id: string) {
  return isObjectId(id) ? findPost(kind, id) : { ok: true as const, value: null };
}

export async function postTitle(kind: PostKind, id: string, fallbackKey: "addTitle" | "editTitle" | "caption") {
  const { t, locale } = await getI18n();
  const loaded = await loadOne(kind, id);
  const name = loaded.ok && loaded.value ? pickLang(loaded.value.title, locale) : "";
  return name || t(`content.kinds.${kind}.${fallbackKey}`);
}

export async function EditPostPage({
  kind,
  params,
  searchParams,
}: {
  kind: PostKind;
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(rules[kind].edit);
  if (!access.allowed) return <NoAccess />;
  const { id } = await params;
  const { t } = await getI18n();
  const back = await backLink(kind, searchParams);
  const [loaded, roles] = await Promise.all([loadOne(kind, id), loadRoleTemplates()]);
  if (!loaded.ok || !loaded.value) {
    return (
      <div className="flex flex-col">
        {back.node}
        {!loaded.ok ? (
          <RetryError>{errorText(loaded.error, t)}</RetryError>
        ) : (
          <EmptyState icon={icons[kind]}>{t(`content.kinds.${kind}.notFound`)}</EmptyState>
        )}
      </div>
    );
  }
  const post = loaded.value;
  const choices = roles.ok ? roles.value : [];
  const entry: PostEntry = {
    id: post.id,
    audience: { audience: post.audience ?? "", owner: post.owner, roles: roleCodesFromList(post.roles, choices) },
    title: post.title,
    description: post.description,
    files: fileLinks(post.files),
    template: post.template,
  };

  return (
    <div className="flex flex-col">
      {back.node}
      <PageHeader title={t(`content.kinds.${kind}.editTitle`)} description={t(`content.kinds.${kind}.intro`)} />
      <PostForm kind={kind} entry={entry} roles={roles.ok ? roles.value : null} backHref={back.href} />
    </div>
  );
}

/* ---------------------------------------------------------------------------------------------- */

export async function PostDetailsPage({
  kind,
  params,
  searchParams,
}: {
  kind: PostKind;
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const access = await requireAccess(rules[kind].page);
  if (!access.allowed) return <NoAccess />;
  const allowed = can(access.viewer, kind);
  const { id } = await params;
  const { t, locale, intlLocale } = await getI18n();
  const back = await backLink(kind, searchParams);
  const loaded = allowed.list ? await loadOne(kind, id) : { ok: true as const, value: null };
  if (!loaded.ok || !loaded.value) {
    return (
      <div className="flex flex-col">
        {back.node}
        {!loaded.ok ? (
          <RetryError>{errorText(loaded.error, t)}</RetryError>
        ) : (
          <EmptyState icon={icons[kind]}>{allowed.list ? t(`content.kinds.${kind}.notFound`) : t("content.errors.listNeedsKey")}</EmptyState>
        )}
      </div>
    );
  }
  const post = loaded.value;
  const name = pickLang(post.title, locale) || t("content.list.untitled");
  const here = `${back.base}/${post.id}?from=${encodeURIComponent(back.href)}`;
  const html = cleanLangHtml(post.description);
  const who = audienceSummary(t, intlLocale, post.audience, post.owner, post.roles);

  return (
    <div className="flex flex-col">
      {back.node}
      <PageHeader
        title={name}
        action={
          allowed.edit ? (
            <AreaLink href={`${back.base}/${post.id}/edit?from=${encodeURIComponent(here)}`} icon="edit">
              {t("content.details.edit")}
            </AreaLink>
          ) : null
        }
      />
      <div className="flex max-w-4xl flex-col gap-6">
        <Section title={t("content.details.title")}>
          <DetailList
            empty={t("content.details.none")}
            items={[
              { label: t("content.details.audience"), value: who.detail ? `${who.kind}: ${who.detail}` : who.kind },
              ...(kind === "policies"
                ? [{ label: t("content.details.template"), value: post.template ? pickLang(post.template.title, locale) : "" }]
                : []),
              { label: t("content.details.created"), value: post.createdAt ? <LocalDateTime value={post.createdAt} /> : "" },
              { label: t("content.details.updated"), value: post.updatedAt ? <LocalDateTime value={post.updatedAt} /> : "" },
              { label: t("content.details.createdBy"), value: post.createdBy },
            ]}
          />
          <PostDetailActions
            kind={kind}
            id={post.id}
            name={name}
            active={post.active}
            canStatus={allowed.status}
            canDelete={allowed.remove}
            backHref={back.href}
          />
        </Section>
        <Section title={t("content.details.text")}>
          <TextByLanguage
            titles={post.title}
            html={html}
            langs={CONTENT_LANGS}
          />
        </Section>
        {postKinds[kind].attachments || post.files.length > 0 ? (
          <Section title={t("content.details.files")}>
            <FileList files={fileLinks(post.files)} />
          </Section>
        ) : null}
      </div>
    </div>
  );
}
