import { redirect } from "next/navigation";

import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

/** `/en/company` opens the panel's Dashboard. */
export default async function CompanyHome() {
  redirect(localizePath(await getLocale(), "/company/dashboard"));
}
