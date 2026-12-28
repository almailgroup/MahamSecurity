import { Building2, IdCard, QrCode, ShieldCheck, Tags, UserCheck, Users } from "lucide-react";

import type { PeopleIcon } from "@/config/company-people";

/** Menu icons of the people and sites pages, drawn by the panel menu. */
export const peopleIcons = {
  employees: Users,
  employeeTypes: Tags,
  siteSupervisors: UserCheck,
  staff: IdCard,
  roles: ShieldCheck,
  sites: Building2,
  qr: QrCode,
} as const satisfies Record<PeopleIcon, unknown>;
