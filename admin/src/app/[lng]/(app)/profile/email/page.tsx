import { PageHeader } from "@/components/ui/page-header";
import { NoAccess } from "@/components/shell/no-access";
import { pageMetadata } from "@/components/shell/placeholder-page";
import { pageAccess } from "@/config/access";
import { getI18n } from "@/i18n/server";
import type { ContactStep } from "@/server/actions/profile";
import { requireAccess } from "@/server/auth";
import { readSealedCookie } from "@/server/session/store";

import { ContactChange } from "../contact-change";

export const generateMetadata = pageMetadata("changeEmail");

/** Change your own email address (needs admin_profile_view and admin_profile_update for a sub admin). */
export default async function ChangeEmailPage() {
  const access = await requireAccess(pageAccess.changeEmail);
  if (!access.allowed) return <NoAccess />;
  const { t } = await getI18n();
  // A change already under way (for example after a reload) continues where it was.
  const progress = await readSealedCookie<ContactStep & { type: number }>("credential");
  const initial: ContactStep =
    progress && progress.type === 2
      ? { stage: progress.stage, contact: progress.contact, sentAt: progress.sentAt }
      : { stage: "start", contact: "", sentAt: 0 };
  return (
    <>
      <PageHeader title={t("pages.changeEmail.title")} description={t("pages.changeEmail.description")} />
      <ContactChange
        type="email"
        current={access.session.user.email || t("account.details.notSet")}
        initial={initial}
      />
    </>
  );
}
