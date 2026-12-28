import { toPermissionGroups, type PermissionGroup } from "@/lib/team/roles";

/*
 * The company permission catalogue (GET /permission/list, type 2) in plain sections that follow
 * the panel's menu headings (People, Sites, Daily work, Requests, Messages, Settings), instead of
 * the database's module names. Each permission keeps the server's own name (`showName`, in the
 * page language). Two admin-only items are hidden, as the old role form hid them for companies:
 * "Change company password" and "Change admin password".
 */

export const SECTION_IDS = [
  "home",
  "employees",
  "employeeTypes",
  "siteSupervisors",
  "sites",
  "staff",
  "schedules",
  "attendance",
  "leave",
  "payroll",
  "tasks",
  "visitors",
  "penalties",
  "incidents",
  "assets",
  "deliveries",
  "requests",
  "support",
  "notes",
  "news",
  "policies",
  "sending",
  "pages",
  "settings",
] as const;

export type SectionId = (typeof SECTION_IDS)[number];

/** Never offered to a company (the old form hid them by their English and Arabic names). */
export const HIDDEN_FOR_COMPANY = ["supervisor_company_changes_password", "admin_changes_password"] as const;

const RULES: [RegExp, SectionId][] = [
  [/^(company_dashboard|sos_list|employee_availability_list)$/, "home"],
  [/^employee_type_/, "employeeTypes"],
  [/^(employee_list_notes|add_notes|edit_notes|delete_notes)$/, "notes"],
  [/^(employee_|expire_document_notification$|supervisor_employee_changes_password$)/, "employees"],
  [/^site_supervisor_/, "siteSupervisors"],
  [/^(site_|supervisor_site_changes_password$)/, "sites"],
  [/^supervisor_support_ticket_/, "support"],
  [/^(supervisor_role_|supervisor_list$|supervisor_add$|supervisor_update$|supervisor_delete$|supervisor_supervisor_changes_password$)/, "staff"],
  [/^(shifting_|instruction_|scheduling_)/, "schedules"],
  [/^(attendance_|manual_entry_|missed_selfie_|peer_verification_)/, "attendance"],
  [/^leave_setting_/, "settings"],
  [/^leave_/, "leave"],
  [/^payroll_/, "payroll"],
  [/^task_/, "tasks"],
  [/^visitor_/, "visitors"],
  [/^penalty_/, "penalties"],
  [/^incident_report_/, "incidents"],
  [/^asset_/, "assets"],
  [/^delivery_/, "deliveries"],
  [/^(complaint_|account_delete_req_|view_request_profile_list$|request_profile_status_action$)/, "requests"],
  [/(news|announcement)/, "news"],
  [/polic/i, "policies"],
  [/^company_send_/, "sending"],
  [/^company_cms_/, "pages"],
  [/(_setting_|^company_setting_|^company_profile_|^company_changes_password$)/, "settings"],
];

/** The section of a permission key, or null when no rule knows it (it keeps the server's module). */
export function sectionOf(key: string): SectionId | null {
  for (const [test, section] of RULES) if (test.test(key)) return section;
  return null;
}

/**
 * GET /permission/list → sections in menu order, each with its permissions in the server's order.
 * Keys no rule knows stay in a group named after the server's module, after the known sections.
 */
export function toCompanySections(data: unknown, label: (section: SectionId) => string): PermissionGroup[] {
  const serverGroups = toPermissionGroups(data);
  const known = new Map<SectionId, PermissionGroup>();
  const unknown: PermissionGroup[] = [];
  for (const group of serverGroups) {
    for (const item of group.items) {
      if ((HIDDEN_FOR_COMPANY as readonly string[]).includes(item.key)) continue;
      const section = sectionOf(item.key);
      if (section) {
        const target = known.get(section) ?? { module: label(section), items: [] };
        target.items.push(item);
        known.set(section, target);
      } else {
        let target = unknown.find((entry) => entry.module === group.module);
        if (!target) {
          target = { module: group.module, items: [] };
          unknown.push(target);
        }
        target.items.push(item);
      }
    }
  }
  return [...SECTION_IDS.flatMap((id) => (known.has(id) ? [known.get(id)!] : [])), ...unknown];
}
