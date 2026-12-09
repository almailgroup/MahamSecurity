import { z } from "zod";

import type { MessageKey } from "@/i18n/types";

const message = (key: MessageKey) => ({ error: key });

/** Sign-in fields. Messages are dictionary keys, translated where they are shown. */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, message("auth.errors.emailRequired"))
    .pipe(z.email(message("auth.errors.emailInvalid"))),
  password: z.string().min(1, message("auth.errors.passwordRequired")),
});
