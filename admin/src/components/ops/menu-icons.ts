import { ClipboardCheck, MessageSquareWarning, NotebookPen, Package, ScrollText, ShieldAlert, Truck, UserRoundCheck } from "lucide-react";

import type { OpsIcon } from "@/config/company-ops";

/** Menu icons of the operations pages (tasks, incidents, visitors, deliveries, assets, notes, policies, complaints). */
export const opsIcons = {
  tasks: ClipboardCheck,
  incidents: ShieldAlert,
  visitors: UserRoundCheck,
  deliveries: Truck,
  assets: Package,
  notes: NotebookPen,
  policies: ScrollText,
  complaints: MessageSquareWarning,
} as const satisfies Record<OpsIcon, unknown>;
