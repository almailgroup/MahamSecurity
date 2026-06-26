import permissionProvider from "@/context/PermissionProvider";
import { useTranslation } from "@/i18n/client";
import { useParams, useSearchParams } from "next/navigation";
import DashboardIcon from "../icons/sidebar/DashboardIcon";
import GuardTypeIcon from "../icons/sidebar/GuardTypeIcon";
import GuardIcon from "../icons/sidebar/GuardIcon";
import SitesIcon from "../icons/sidebar/SitesIcon";
import ShiftingIcon from "../icons/sidebar/ShiftingIcon";
import InstructionIcon from "../icons/sidebar/InstructionIcon";
import SchedulingIcon from "../icons/sidebar/SchedulingIcon";
import LeavePolicyIcon from "../icons/sidebar/LeavePolicyIcon";
import SettingsIcon from "../icons/sidebar/SettingsIcon";
import VisitorsIcon from "../icons/sidebar/VisitorsIcon";
import AttendanceIcon from "../icons/sidebar/AttendanceIcon";
import { UserType } from "@/actions/clientCommon";
import LeaveIcon from "../icons/sidebar/LeaveIcon";
import PayrollIcon from "../icons/sidebar/PayrollIcon";
import TaskIcon from "../icons/sidebar/TaskIcon";
import SupportTicketIcon from "../icons/sidebar/SupportTicketIcon";
import RolePermissionIcon from "../icons/sidebar/RolePermissionIcon";
import { useAuthStore } from "@/hooks/useAuthStore";
import { NotebookTabs, ListTodo, FileWarning, MessageSquare } from "lucide-react";

type Submenu = {
  href: string;
  label: string;
  active: boolean;
  nestedSubMenu?: Submenu[];
};

type Menu = {
  href: string;
  label: string;
  active: boolean;
  icon: JSX.Element;
  submenus: Submenu[];
};

type Group = {
  groupLabel: string;
  menus: Menu[];
};

export function useMenuList(pathname: string): Group[] {
  const { admin, permissions } = permissionProvider();

  const useStore = useAuthStore();
  const { adminData } = useStore();
  const hasSubAdmin = admin == 1;
  const params = useParams() as { lng: string; webUser: string };
  const { lng, webUser } = params;
  const { t } = useTranslation(lng);
  const searchParams = useSearchParams();
  const ticketType = searchParams?.get("type");

  // const searchParams = useSearchParams() as { get: (key: string) => string | null };
  // const ticketId: any = searchParams.get("id")
  // const { data: userData } = useQuery(
  //   useMemo(() => ["ticketDetails", ticketId], [ticketId]),
  //   async () => {
  //     const response = await ticketDetails(ticketId);
  //     return response?.data
  //   },
  //   {
  //     enabled: !!ticketId,
  //     refetchOnWindowFocus: false,
  //   },
  // )

  const adminCmpList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("company_list"));
  const adminPackageList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("package_list"));
  const adminRolePermissionList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      (permissions.includes("admin_role_list") || permissions.includes("sub_admin_list")));
  const adminSupportTicketList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_support_ticket_list"));
  const adminCmsList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_cms_page_view"));
  // const adminSettingList = [UserType.ADMIN].includes(adminData.userType) || ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_setting_view"));

  const cmpGuardTypeList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("guard_type_list"));
  const cmpGuardList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("guard_list"));
  const cmpNotesList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("employee_list_notes"));
  const adminNotesList =
    [UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData.userType);
  const cmpFeedbacksList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("employee_list_feedbacks"));
  const adminFeedbacksList =
    [UserType.ADMIN, UserType.SUB_ADMIN].includes(adminData.userType);
  const cmpEmployeeAvailabilityList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("employee_availability_list"));
  const cmpSiteList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("site_list"));
  const cmpShiftingList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("shifting_list"));
  const cmpInstructionList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("instruction_list"));
  const cmpSchedulingList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("scheduling_list"));
  const cmpLeavePolicyList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("leave_policy_list"));
  const cmpCMSList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("company_cms_page_view"));

  const cmpLeaveList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("leave_list"));
  const cmpPayrollList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("payroll_setting_list"));
  const cmpTaskList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("task_main_list"));
  const cmpSettingList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) &&
      (permissions.includes("availability_setting_view") ||
        permissions.includes("holiday_setting_view") ||
        // permissions.includes("leave_setting_view") ||
        permissions.includes("common_setting_view")));
  const cmpVisitorList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("visitor_list"));
  const cmpAttendanceList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("attendance_list"));
  const cmpComplainList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("complaint_list"));
  const cmpRolePermissionList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) &&
      (permissions.includes("supervisor_role_list") || permissions.includes("supervisor_list")));
  const cmpSupportTicketList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("supervisor_support_ticket_list"));
  const cmpSosList =
    [UserType.ADMIN, UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_sos_list")) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("sos_list"));
  const cmpProfileRequestList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("view_request_profile_list"));
  const cmpEmployeeActivationRequestList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("employee_activation_request_list"));
  const cmpIncidentReportList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("incident_report_list"));

  return [
    {
      groupLabel: "",
      menus: [
        {
          href: `${webUser}/dashboard`,
          label: t("general_module.dashboard"),
          active: pathname.includes("dashboard"),
          icon: <DashboardIcon className="size-5" />,
          submenus: [],
        },
      ],
    },

    // For admin and subadmin
    ...(adminCmpList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/company`,
              label: t("company_module.company"),
              active:
                pathname.includes("company") ||
                pathname.includes("guard/list") ||
                pathname.includes("site/list") ||
                pathname.includes("guard/view") ||
                pathname.includes("site/view"),
              icon: <InstructionIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminPackageList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/package`,
              label: t("package.package"),
              active: pathname.includes("package"),
              icon: <DashboardIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminRolePermissionList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("role.role_permission"),
              active:
                pathname.includes("role/list") ||
                pathname.includes("role/add") ||
                pathname.includes("role/edit") ||
                pathname.includes("subadmin/list"),
              icon: <RolePermissionIcon className="size-5" />,
              submenus: [
                ...([UserType.ADMIN].includes(adminData.userType) ||
                  ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("sub_admin_list"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/subadmin/list`,
                      label: t("role.admin_list"),
                      active: pathname.includes("subadmin/list"),
                    },
                  ]
                  : []),
                ...([UserType.ADMIN].includes(adminData.userType) ||
                  ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_role_list"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/role/list`,
                      label: t("role.role_list"),
                      active:
                        pathname.includes("role/list") ||
                        pathname.includes("role/add") ||
                        pathname.includes("role/edit"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(adminSupportTicketList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/support-ticket`,
              label: t("general_module.support_ticket"),
              active: pathname.includes("support-ticket") || pathname.includes("support-ticket/chat"),
              icon: <SupportTicketIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminCmsList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/cms`,
              label: t("cms.cms"),
              active: pathname.includes("/cms"),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminNotesList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("notes.notes_list") || "Notes",
              active: pathname.includes("guard-notes"),
              icon: <NotebookTabs className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/guard-notes/guard`,
                  label: t("notes.guard_notes"),
                  active: pathname.includes("guard-notes/guard"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/site`,
                  label: t("notes.site_notes"),
                  active: pathname.includes("guard-notes/site"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/company`,
                  label: t("notes.company_notes"),
                  active: pathname.includes("guard-notes/company"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/admin`,
                  label: t("notes.admin_notes"),
                  active: pathname.includes("guard-notes/admin"),
                },
              ],
            },
          ],
        },
      ]
      : []),

    ...(adminFeedbacksList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("feedback.feedbacks_list") || "Feedbacks",
              active: pathname.includes("feedbacks"),
              icon: <MessageSquare className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/feedbacks/guard`,
                  label: t("feedback.guard_feedback"),
                  active: pathname.includes("feedbacks/guard"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/site`,
                  label: t("feedback.site_feedback"),
                  active: pathname.includes("feedbacks/site"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/company`,
                  label: t("feedback.company_feedback"),
                  active: pathname.includes("feedbacks/company"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/admin`,
                  label: t("feedback.admin_feedback"),
                  active: pathname.includes("feedbacks/admin"),
                },
              ],
            },
          ],
        },
      ]
      : []),

    // For company and supervisor
    ...(cmpGuardTypeList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/guard-type`,
              label: t("guard_type_module.guard_type"),
              active: pathname.includes("guard-type"),
              icon: <GuardTypeIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpGuardList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/guard/list`,
              label: t("guard_module.guard"),
              active:
                pathname.includes("guard/list") ||
                pathname.includes("guard/add") ||
                pathname.includes("guard/edit") ||
                pathname.includes("guard/view"),
              icon: <GuardIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpProfileRequestList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/profile-update-requests`,
              label: t("profile_request.profile_update_requests"),
              active: pathname.includes("profile-update-requests"),
              icon: <GuardIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpEmployeeActivationRequestList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/employee-activation-requests`,
              label: t("employee_activation_request.employee_activation_requests"),
              active: pathname.includes("employee-activation-requests"),
              icon: <GuardIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpSiteList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/site/list`,
              label: t("site.sites"),
              active:
                pathname.includes("site/list") ||
                pathname.includes("site/add") ||
                pathname.includes("site/edit") ||
                pathname.includes("site/view"),
              icon: <SitesIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpShiftingList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/shifting`,
              label: t("shifting.shifting"),
              active: pathname.includes("shifting"),
              icon: <ShiftingIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpInstructionList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/instruction`,
              label: t("instruction.instruction"),
              active: pathname.includes("instruction"),
              icon: <InstructionIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpSchedulingList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("scheduling.scheduling"),
              active: pathname.includes("scheduling"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/scheduling`,
                  label: t("scheduling.scheduling_list"),
                  active:
                    pathname.includes("/scheduling") && !pathname.includes("employee-availability"),
                },
                ...(cmpEmployeeAvailabilityList
                  ? [
                    {
                      href: `/${lng}/${webUser}/scheduling/employee-availability`,
                      label: t("dashboard.guard_availability_list"),
                      active: pathname.includes("employee-availability"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpLeavePolicyList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/leave-policy/list`,
              label: t("leavePolicy.leave_policy"),
              active: pathname.includes("/leave-policy/list") || pathname.includes("/leave-policy/add") || pathname.includes("/leave-policy/view"),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpCMSList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/cms`,
              label: t("cms.cms"),
              active: pathname.includes("/cms"),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpLeaveList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/leave`,
              label: t("leave.leave"),
              active:
                pathname.includes("/leave") &&
                !pathname.includes("/leave-policy/list") &&
                !pathname.includes("/leave-policy/add") &&
                !pathname.includes("/leave-policy/view") &&
                !pathname.includes("/leave-setting"),
              icon: <LeaveIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpPayrollList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/payroll/list`,
              label: t("payroll.payroll"),
              active:
                pathname.includes("payroll/list") ||
                pathname.includes("payroll/edit") ||
                pathname.includes("payroll/payslip") ||
                pathname.includes("payroll/run"),
              icon: <PayrollIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpTaskList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/task`,
              label: t("task.task"),
              active: pathname.includes("/task"),
              icon: <ListTodo className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpNotesList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("notes.notes_list") || "Notes",
              active: pathname.includes("guard-notes"),
              icon: <NotebookTabs className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/guard-notes/guard`,
                  label: t("notes.guard_notes"),
                  active: pathname.includes("guard-notes/guard"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/site`,
                  label: t("notes.site_notes"),
                  active: pathname.includes("guard-notes/site"),
                },
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("employee_list_notes"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/guard-notes/company`,
                      label: t("notes.company_notes"),
                      active: pathname.includes("guard-notes/company"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpFeedbacksList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("feedback.feedbacks_list") || "Feedbacks",
              active: pathname.includes("feedbacks"),
              icon: <MessageSquare className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/feedbacks/guard`,
                  label: t("feedback.guard_feedback"),
                  active: pathname.includes("feedbacks/guard"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/site`,
                  label: t("feedback.site_feedback"),
                  active: pathname.includes("feedbacks/site"),
                },
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("employee_list_feedbacks"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/feedbacks/company`,
                      label: t("feedback.company_feedback"),
                      active: pathname.includes("feedbacks/company"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),


    ...(cmpIncidentReportList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("incident_report.incident_reports"),
              active:
                pathname.includes("incident-reports/site") ||
                pathname.includes("incident-reports/guard"),
              icon: <FileWarning className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/incident-reports/site`,
                  label: t("incident_report.site_incident_reports"),
                  active: pathname.includes("incident-reports/site"),
                },
                {
                  href: `/${lng}/${webUser}/incident-reports/guard`,
                  label: t("incident_report.guard_incident_reports"),
                  active: pathname.includes("incident-reports/guard"),
                },
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpSettingList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("general_module.settings"),
              active:
                pathname.includes("settings/holiday-setting") ||
                pathname.includes("settings/availability-setting") ||
                // pathname.includes("settings/leave-setting") ||
                pathname.includes("settings/attendance-days-setting"),
              icon: <SettingsIcon className="size-5" />,
              submenus: [
                /* Availability Settings — submenu hidden from sidebar; uncomment to show again
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) &&
                    permissions.includes("availability_setting_view"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/settings/availability-setting`,
                      label: t("general_module.availability_setting"),
                      active: pathname.includes("settings/availability-setting"),
                    },
                  ]
                  : []),
                */
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) &&
                    permissions.includes("holiday_setting_view"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/settings/holiday-setting`,
                      label: t("general_module.holiday_setting"),
                      active: pathname.includes("settings/holiday-setting"),
                    },
                  ]
                  : []),
                /* Leave Settings — submenu hidden from sidebar; uncomment to show again
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) &&
                    permissions.includes("leave_setting_view"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/settings/leave-setting`,
                      label: t("general_module.leave_setting"),
                      active: pathname.includes("/settings/leave-setting"),
                    },
                  ]
                  : []),
                */
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) &&
                    permissions.includes("common_setting_view"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/settings/common-setting`,
                      label: t("general_module.common_setting"),
                      active: pathname.includes("/settings/common-setting"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpVisitorList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/visitor`,
              label: t("visitor.visitor"),
              active: pathname.includes("visitor"),
              icon: <VisitorsIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpAttendanceList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("attendance.attendance"),
              active:
                (pathname.includes("attendance") && !pathname.includes("attendance-days-setting")) ||
                pathname.includes("attendance-approval") ||
                pathname.includes("manual-entry"),
              icon: <AttendanceIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/attendance`,
                  label: t("attendance.attendance"),
                  active:
                    pathname.includes("attendance") &&
                    !pathname.includes("attendance-days-setting") &&
                    !pathname.includes("attendance-approval") &&
                    !pathname.includes("manual-entry"),
                },
                {
                  href: `/${lng}/${webUser}/attendance-approval`,
                  label: t("attendance.approval_list"),
                  active: pathname.includes("attendance-approval"),
                },
                {
                  href: `/${lng}/${webUser}/manual-entry`,
                  label: t("attendance.manual_entry_list"),
                  active: pathname.includes("manual-entry"),
                },
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpComplainList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("complain.complain"),
              active:
                pathname.includes("complain/site") ||
                pathname.includes("complain/guard") ||
                pathname.includes("complain/details"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/complain/site`,
                  label: t("complain.site_complain"),
                  active: pathname.includes("complain/site"),
                },
                {
                  href: `/${lng}/${webUser}/complain/guard`,
                  label: t("complain.guard_complain"),
                  active: pathname.includes("complain/guard"),
                },
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpRolePermissionList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("role.role_permission"),
              active:
                pathname.includes("role/list") ||
                pathname.includes("role/add") ||
                pathname.includes("role/edit") ||
                pathname.includes("supervisor/list"),
              icon: <RolePermissionIcon className="size-5" />,
              submenus: [
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) &&
                    permissions.includes("supervisor_list"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/supervisor/list`,
                      label: t("role.supervisor_list"),
                      active: pathname.includes("supervisor/list"),
                    },
                  ]
                  : []),
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) &&
                    permissions.includes("supervisor_role_list"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/role/list`,
                      label: t("role.role_list"),
                      active:
                        pathname.includes("role/list") ||
                        pathname.includes("role/add") ||
                        pathname.includes("role/edit"),
                    },
                  ]
                  : []),
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpSosList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/sos`,
              label: t("sos.sos"),
              active: pathname.includes("/sos"),
              icon: <SupportTicketIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(cmpSupportTicketList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("general_module.support_ticket"),
              active:
                pathname.includes("support-ticket/admin") ||
                pathname.includes("support-ticket/guard") ||
                pathname.includes("support-ticket/chat") ||
                pathname.includes("support-ticket/site"),
              icon: <SupportTicketIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/support-ticket/admin`,
                  label: t("general_module.admin"),
                  active:
                    pathname.includes("support-ticket/admin") || (pathname.includes("support-ticket/chat") && ticketType === "admin"),
                },
                {
                  href: `/${lng}/${webUser}/support-ticket/guard`,
                  label: t("general_module.guard"),
                  active:
                    pathname.includes("support-ticket/guard") || (pathname.includes("support-ticket/chat") && ticketType === "guard"),
                },
                {
                  href: `/${lng}/${webUser}/support-ticket/site`,
                  label: t("general_module.site"),
                  active:
                    pathname.includes("/support-ticket/site") || (pathname.includes("support-ticket/chat") && ticketType === "site"),
                },
              ],
            },
          ],
        },
      ]
      : []),



    // For sites
    ...(adminData?.userType === UserType.SITES
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/guard/list`,
              label: t("guard_module.guard"),
              active: pathname.includes("guard/list") || pathname.includes("guard/view"),
              icon: <GuardIcon className="size-5" />,
              submenus: [],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/profile-update-requests`,
              label: t("profile_request.profile_update_requests"),
              active: pathname.includes("profile-update-requests"),
              icon: <GuardIcon className="size-5" />,
              submenus: [],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/employee-activation-requests`,
              label: t("employee_activation_request.employee_activation_requests"),
              active: pathname.includes("employee-activation-requests"),
              icon: <GuardIcon className="size-5" />,
              submenus: [],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("attendance.attendance"),
              active:
                pathname.includes("attendance") ||
                pathname.includes("attendance-approval") ||
                pathname.includes("manual-entry"),
              icon: <AttendanceIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/attendance`,
                  label: t("attendance.attendance"),
                  active:
                    pathname.includes("attendance") &&
                    !pathname.includes("attendance-approval") &&
                    !pathname.includes("manual-entry"),
                },
                {
                  href: `/${lng}/${webUser}/attendance-approval`,
                  label: t("attendance.approval_list"),
                  active: pathname.includes("attendance-approval"),
                },
                {
                  href: `/${lng}/${webUser}/manual-entry`,
                  label: t("attendance.manual_entry_list"),
                  active: pathname.includes("manual-entry"),
                },
              ],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/leave`,
              label: t("leave.leave"),
              active:
                pathname.includes("/leave") &&
                !pathname.includes("/leave-policy/list") &&
                !pathname.includes("/leave-policy/add") &&
                !pathname.includes("/leave-policy/view") &&
                !pathname.includes("/leave-setting"),
              icon: <LeaveIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/guard-task`,
              label: t("task.task"),
              active: pathname.includes("/task-detail") || pathname.includes("/guard-task"),
              icon: <TaskIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/visitor`,
              label: t("visitor.visitor"),
              active: pathname.includes("visitor"),
              icon: <VisitorsIcon className="size-5" />,
              submenus: [],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/instruction`,
              label: t("instruction.instruction"),
              active: pathname.includes("instruction"),
              icon: <InstructionIcon className="size-5" />,
              submenus: [],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/shifting`,
              label: t("shifting.shifting"),
              active: pathname.includes("shifting"),
              icon: <ShiftingIcon className="size-5" />,
              submenus: [],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("scheduling.scheduling"),
              active: pathname.includes("scheduling"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/scheduling`,
                  label: t("scheduling.scheduling_list"),
                  active:
                    pathname.includes("/scheduling") && !pathname.includes("employee-availability"),
                },
              ],
            },
          ],
        },

        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("complain.complain"),
              active:
                pathname.includes("/complain") &&
                !pathname.includes("/complain/details"),
              icon: <SchedulingIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/complain/guard`,
                  label: t("complain.guard_complain"),
                  active: pathname.includes("complain/guard"),
                },
                {
                  href: `/${lng}/${webUser}/complain/site`,
                  label: t("complain.site_complain"),
                  active: pathname.includes("complain/site"),
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/sos`,
              label: t("sos.sos"),
              active: pathname.includes("/sos"),
              icon: <SupportTicketIcon className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("notes.notes_list") || "Notes",
              active: pathname.includes("guard-notes"),
              icon: <NotebookTabs className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/guard-notes/guard`,
                  label: t("notes.guard_notes"),
                  active: pathname.includes("guard-notes/guard"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/site`,
                  label: t("notes.site_notes"),
                  active: pathname.includes("guard-notes/site"),
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("feedback.feedbacks_list") || "Feedbacks",
              active: pathname.includes("feedbacks"),
              icon: <MessageSquare className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/feedbacks/guard`,
                  label: t("feedback.guard_feedback"),
                  active: pathname.includes("feedbacks/guard"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/site`,
                  label: t("feedback.site_feedback"),
                  active: pathname.includes("feedbacks/site"),
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("incident_report.incident_reports"),
              active:
                pathname.includes("incident-reports/site") ||
                pathname.includes("incident-reports/guard") ||
                (pathname.includes("incident-reports") &&
                  !pathname.includes("incident-reports/site") &&
                  !pathname.includes("incident-reports/guard")),
              icon: <FileWarning className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/incident-reports/site`,
                  label: t("incident_report.site_incident_reports"),
                  active:
                    pathname.includes("incident-reports/site") ||
                    (pathname.includes("incident-reports") &&
                      !pathname.includes("incident-reports/site") &&
                      !pathname.includes("incident-reports/guard")),
                },
                {
                  href: `/${lng}/${webUser}/incident-reports/guard`,
                  label: t("incident_report.guard_incident_reports"),
                  active: pathname.includes("incident-reports/guard"),
                },
              ],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("general_module.support_ticket"),
              active:
                pathname.includes("support-ticket/company") ||
                pathname.includes("support-ticket/guards") ||
                pathname.includes("support-ticket/chat"),
              icon: <SupportTicketIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/support-ticket/company`,
                  label: t("general_module.company"),
                  active: pathname.includes("company") || pathname.includes("support-ticket/chat"),
                },
                {
                  href: `/${lng}/${webUser}/support-ticket/guards`,
                  label: t("general_module.guard"),
                  active: pathname.includes("guards") || pathname.includes("support-ticket/chat"),
                },
              ],
            },
          ],
        },
      ]
      : []),
  ];
}
