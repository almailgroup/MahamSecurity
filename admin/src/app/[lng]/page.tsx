import { redirect } from "next/navigation";

import { localizePath } from "@/i18n/config";
import { getLocale } from "@/i18n/server";

/** `/en` opens the Dashboard. (When sign-in exists, signed-out people go to the sign-in page.) */
export default async function LocaleHome() {
  redirect(localizePath(await getLocale(), "/dashboard"));
}
