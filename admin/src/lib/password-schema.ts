import { z } from "zod";

import type { MessageKey } from "@/i18n/types";

import { meetsPasswordRules } from "./password-rules";

const message = (key: MessageKey) => ({ error: key });

const newPassword = z
  .string()
  .min(1, message("password.errors.newRequired"))
  // An empty field gets only "Enter a new password", not the rules message as well.
  .refine((value) => value === "" || meetsPasswordRules(value), message("password.errors.rules"));
const confirmPassword = z.string().min(1, message("password.errors.confirmRequired"));

const matches = (values: { newPassword: string; confirmPassword: string }) =>
  !values.newPassword || !values.confirmPassword || values.newPassword === values.confirmPassword;

/** New password and its confirmation (forgot password, and another person's password). */
export const newPasswordSchema = z
  .object({ newPassword, confirmPassword })
  .refine(matches, { ...message("password.errors.mismatch"), path: ["confirmPassword"] });

/** Changing your own password: the current one too, and the new one must differ from it. */
export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, message("password.errors.currentRequired")),
    newPassword,
    confirmPassword,
  })
  .refine(matches, { ...message("password.errors.mismatch"), path: ["confirmPassword"] })
  .refine((values) => !values.currentPassword || values.currentPassword !== values.newPassword, {
    ...message("password.errors.sameAsCurrent"),
    path: ["newPassword"],
  });
