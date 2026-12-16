import "server-only";

import type { Translator } from "@/i18n/translate";
import { meetsPasswordRules } from "@/lib/password-rules";

/**
 * Checks a new password and its confirmation the way the backend does (8–20 characters with a
 * small letter, a capital letter, a number and a symbol). Returns field messages, or null.
 */
export function newPasswordProblems(
  t: Translator["t"],
  values: { newPassword: string; confirmPassword: string; currentPassword?: string },
  names: { newPassword: string; confirmPassword: string } = { newPassword: "newPassword", confirmPassword: "confirmPassword" },
): Record<string, string> | null {
  const fields: Record<string, string> = {};
  if (!values.newPassword) fields[names.newPassword] = t("password.errors.newRequired");
  else if (!meetsPasswordRules(values.newPassword)) fields[names.newPassword] = t("password.errors.rules");
  else if (values.currentPassword !== undefined && values.currentPassword === values.newPassword) {
    fields[names.newPassword] = t("password.errors.sameAsCurrent");
  }
  if (!values.confirmPassword) fields[names.confirmPassword] = t("password.errors.confirmRequired");
  else if (values.newPassword && values.confirmPassword !== values.newPassword) {
    fields[names.confirmPassword] = t("password.errors.mismatch");
  }
  return Object.keys(fields).length > 0 ? fields : null;
}
