import { CalendarOff, FileSliders, Gavel, ListChecks, Wallet } from "lucide-react";

import type { PayIcon } from "@/config/company-pay";

/** Menu icons of the leave, payroll and penalty pages, drawn by the panel menu. */
export const payIcons = {
  leave: CalendarOff,
  leavePolicies: FileSliders,
  payroll: Wallet,
  penalties: Gavel,
  penaltyOptions: ListChecks,
} as const satisfies Record<PayIcon, unknown>;
