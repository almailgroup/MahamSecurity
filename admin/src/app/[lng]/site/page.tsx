import { redirect } from "next/navigation";

import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

/** `/en/site` opens the panel's Dashboard. */
export default async function SiteHome() {
  redirect(localizePath(await getLocale(), "/site/dashboard"));
}
