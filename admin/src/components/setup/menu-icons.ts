import { Settings2, UserPen, UserX } from "lucide-react";

import type { SetupIcon } from "@/config/company-setup";

/** Menu icons of the company setup pages (profile update and account delete requests, settings). */
export const setupIcons = {
  profileRequests: UserPen,
  deleteRequests: UserX,
  companySettings: Settings2,
} as const satisfies Record<SetupIcon, unknown>;
