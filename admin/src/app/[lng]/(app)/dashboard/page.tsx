import { ComingSoon } from "@/components/ui/coming-soon";
import { PageHeader } from "@/components/ui/page-header";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { getI18n } from "@/i18n/server";
import { requireSession } from "@/server/auth";

export const generateMetadata = pageMetadata("dashboard");

/** A placeholder until batch W2 builds the dashboard; it already greets the person by name. */
export default async function DashboardPage() {
  const session = await requireSession();
  const { t } = await getI18n();
  const firstName = session.user.name.split(/\s+/)[0] || session.user.name;
  return (
    <>
      <PageHeader title={t("home.greeting", { name: firstName })} description={t("home.intro")} />
      <ComingSoon title={t("common.comingSoon")} detail={t("common.comingSoonDetail")} />
    </>
  );
}
