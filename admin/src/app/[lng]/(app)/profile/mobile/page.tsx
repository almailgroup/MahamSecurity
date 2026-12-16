import { PageHeader } from "@/components/ui/page-header";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { pageAccess } from "@/config/access";
import { getI18n } from "@/i18n/server";
import type { ContactStep } from "@/server/actions/profile";
import { requireAccess } from "@/server/auth";
import { readSealedCookie } from "@/server/session/store";

import { ContactChange } from "../contact-change";

export const generateMetadata = pageMetadata("changeMobile");

/** Change your own mobile number (needs admin_profile_view and admin_profile_update for a sub admin). */
export default async function ChangeMobilePage() {
  const access = await requireAccess(pageAccess.changeMobile);
  if (!access.allowed) return <NoAccess />;
  const { t } = await getI18n();
  // A change already under way (for example after a reload) continues where it was.
  const progress = await readSealedCookie<ContactStep & { type: number }>("credential");
  const initial: ContactStep =
    progress && progress.type === 1
      ? { stage: progress.stage, contact: progress.contact, sentAt: progress.sentAt }
      : { stage: "start", contact: "", sentAt: 0 };
  return (
    <>
      <PageHeader title={t("pages.changeMobile.title")} description={t("pages.changeMobile.description")} />
      <ContactChange
        type="mobile"
        current={access.session.user.mobile || t("account.details.notSet")}
        initial={initial}
      />
    </>
  );
}
