import { SearchX } from "lucide-react";

import { PlaceLinks } from "@/components/comms/message-media";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { LocalDateTime } from "@/components/team/local-date-time";
import { RetryError } from "@/components/team/retry-error";
import { TeamLink } from "@/components/team/team-link";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { Section } from "@/components/ui/section";
import { sosAccess } from "@/config/comms-access";
import { localizePath } from "@/i18n/config";
import { getI18n } from "@/i18n/server";
import { senderRoleKey, toSos } from "@/lib/sos/alerts";
import { isObjectId } from "@/lib/team/list-params";
import { pageApi } from "@/server/api/client";
import { requireAccess } from "@/server/auth";

import { SenderRole } from "../sender-role";
import { SosReplies } from "./sos-replies";
import { isolate } from "@/lib/comms/bidi";

export const generateMetadata = pageMetadata("sos");

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-label font-medium text-fg-muted">{label}</dt>
      <dd className="text-body break-words text-fg">{children}</dd>
    </div>
  );
}

/** One SOS alert: what, who, where (with map links), the site chain, and the replies. */
export default async function SosDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const access = await requireAccess(sosAccess.list);
  if (!access.allowed) return <NoAccess />;
  const { id } = await params;
  const { t, locale } = await getI18n();
  const back = (
    <div className="mb-4">
      <TeamLink href={localizePath(locale, "/sos")} icon="back" variant="ghost" size="md">
        {t("sos.back")}
      </TeamLink>
    </div>
  );
  const notFound = (
    <>
      {back}
      <EmptyState icon={SearchX}>{t("sos.notFound")}</EmptyState>
    </>
  );
  if (!isObjectId(id)) return notFound;
  const result = await pageApi<unknown>(`/sos/details/${id}`);
  if (!result.ok) {
    if (result.error.kind === "message" && (result.error.status === 404 || result.error.status === 400)) return notFound;
    return (
      <>
        {back}
        <RetryError>{t("sos.loadOneFailed")}</RetryError>
      </>
    );
  }
  const sos = toSos(result.data);
  if (!sos) return notFound;
  const name = sos.sender.name || t("sos.unknownPerson");

  return (
    <>
      {back}
      <PageHeader title={t("sos.details.title", { name: isolate(name, locale) })} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Section title={t("sos.details.what")}>
          <dl className="flex flex-col gap-4">
            <Detail label={t("sos.details.message")}>
              <span dir="auto" className="whitespace-pre-wrap">
                {sos.message || t("sos.noMessage")}
              </span>
            </Detail>
            <Detail label={t("sos.columns.when")}>
              <LocalDateTime value={sos.createdAt} />
            </Detail>
            <Detail label={t("sos.columns.who")}>
              <bdi className="block">{name}</bdi>
              <SenderRole kind={senderRoleKey(sos.sender.userType)} guardType={sos.sender.guardType} roleName={sos.sender.roleName} />
            </Detail>
            <Detail label={t("sos.columns.company")}>{sos.company ? <bdi>{sos.company}</bdi> : "—"}</Detail>
            {sos.site ? (
              <Detail label={t("sos.details.site")}>
                <bdi>{sos.site}</bdi>
              </Detail>
            ) : null}
            {sos.supervisors.length > 0 ? (
              <Detail label={t("sos.details.supervisors")}>
                <bdi>{sos.supervisors.join(locale === "ar" ? "، " : ", ")}</bdi>
              </Detail>
            ) : null}
          </dl>
        </Section>
        <Section title={t("sos.details.where")}>
          <dl className="flex flex-col gap-4">
            <Detail label={t("sos.details.address")}>
              <span dir="auto">{sos.address || t("sos.noAddress")}</span>
            </Detail>
            {sos.latitude !== null && sos.longitude !== null ? (
              <Detail label={t("sos.details.coordinates")}>
                <span dir="ltr" className="tabular-nums">
                  {sos.latitude.toFixed(6)}, {sos.longitude.toFixed(6)}
                </span>
              </Detail>
            ) : null}
          </dl>
          <div className="mt-5">
            {sos.latitude !== null && sos.longitude !== null ? (
              <PlaceLinks latitude={sos.latitude} longitude={sos.longitude} label={t("sos.details.map")} />
            ) : (
              <p className="text-body text-fg-muted">{t("sos.details.noMap")}</p>
            )}
          </div>
        </Section>
      </div>
      <div className="mt-6">
        <SosReplies sosId={sos.id} initial={sos.responses} canReply={sos.sender.id !== access.session.user.id} />
      </div>
    </>
  );
}
