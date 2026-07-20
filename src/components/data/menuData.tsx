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
import { NotebookTabs, ListTodo, FileWarning, MessageSquare, Camera, CircleDollarSign, Newspaper, Megaphone } from "lucide-react";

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
  const adminNewsList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_news_create_list"));
  // const adminSettingList = [UserType.ADMIN].includes(adminData.userType) || ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_setting_view"));
  const adminSettingList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) &&
      permissions.includes("common_setting_view"));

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
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_employee_list_notes"));
  const adminFeedbackList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("feedback_list"));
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
  // News Assign is always visible for Company and all Supervisor roles
  const cmpNewsList =
    [UserType.COMPANY, UserType.SUPERVISOR].includes(adminData.userType);
  // News Create List is only visible when news_create_list permission is granted
  // Company owner always has Create News; Supervisor only if news_create_list is granted
  const cmpNewsManagementList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("news_create_list"));

  // Announcement: Assign is always visible for Company and all Supervisor roles
  const cmpAnnouncementList =
    [UserType.COMPANY, UserType.SUPERVISOR].includes(adminData.userType);
  // Announcement Create List is only visible when announcement_create_list permission is granted
  const cmpAnnouncementManagementList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("announcement_create_list"));
  const adminAnnouncementList =
    [UserType.ADMIN].includes(adminData.userType) ||
    ([UserType.SUB_ADMIN].includes(adminData.userType) && permissions.includes("admin_announcement_create_list"));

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
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("account_delete_req_list"));
  const cmpIncidentReportList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("incident_report_list"));
  const cmpPenaltyList =
    [UserType.COMPANY].includes(adminData.userType) ||
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("penalty_list"));
  const cmpMissedSelfieList =
    [UserType.COMPANY /*, UserType.SITES */].includes(adminData.userType) || // TODO: Uncomment SITES when site side is enabled
    ([UserType.SUPERVISOR].includes(adminData.userType) && permissions.includes("attendance_list"));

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
                (pathname.includes("company") && !pathname.includes("feedbacks") && !pathname.includes("notes")) ||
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

    ...(adminNewsList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/news`,
              label: t("news.news"),
              active: pathname.includes("/news"),
              icon: <Newspaper className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    ...(adminAnnouncementList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/announcement`,
              label: t("announcement.announcement"),
              active: pathname.includes("/announcement"),
              icon: <Megaphone className="size-5" />,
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
                  href: `/${lng}/${webUser}/guard-notes/admin`,
                  label: t("notes.admin_notes"),
                  active: pathname.includes("guard-notes/admin"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/company`,
                  label: t("notes.company_notes"),
                  active: pathname.includes("guard-notes/company"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/site`,
                  label: t("notes.site_notes"),
                  active: pathname.includes("guard-notes/site"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/guard`,
                  label: t("notes.employee_notes"),
                  active: pathname.includes("guard-notes/guard"),
                },
              ],
            },
          ],
        },
      ]
      : []),

    ...(adminFeedbackList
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
                  href: `/${lng}/${webUser}/feedbacks/admin`,
                  label: t("feedback.subadmin_feedback") || "Sub Admin Feedback",
                  active: pathname.includes("feedbacks/admin"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/company`,
                  label: t("feedback.company_feedback"),
                  active: pathname.includes("feedbacks/company"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/site`,
                  label: t("feedback.site_feedback"),
                  active: pathname.includes("feedbacks/site"),
                },
                {
                  href: `/${lng}/${webUser}/feedbacks/guard`,
                  label: t("feedback.guard_feedback"),
                  active: pathname.includes("feedbacks/guard"),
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

    ...(cmpLeavePolicyList || cmpLeaveList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("leave_management.leave_management") || "Leave Management",
              active:
                pathname.includes("/leave-policy") ||
                (pathname.includes("/leave") && !pathname.includes("/leave-setting")),
              icon: <LeavePolicyIcon className="size-5" />,
              submenus: [
                ...(cmpLeavePolicyList
                  ? [
                    {
                      href: `/${lng}/${webUser}/leave-policy/list`,
                      label: t("leavePolicy.leave_policy"),
                      active:
                        pathname.includes("/leave-policy/list") ||
                        pathname.includes("/leave-policy/add") ||
                        pathname.includes("/leave-policy/view"),
                    },
                  ]
                  : []),
                ...(cmpLeaveList
                  ? [
                    {
                      href: `/${lng}/${webUser}/leave`,
                      label: t("leave.leave"),
                      active:
                        pathname.includes("/leave") &&
                        !pathname.includes("/leave-policy/list") &&
                        !pathname.includes("/leave-policy/add") &&
                        !pathname.includes("/leave-policy/view") &&
                        !pathname.includes("/leave-setting"),
                    },
                  ]
                  : []),
              ],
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

    ...(cmpPenaltyList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/penalties/list`,
              label: t("penalty.penalties") || "Penalties",
              active: pathname.includes("penalties"),
              icon: <CircleDollarSign className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),

    // ...(cmpTaskList
    //   ? [
    //     {
    //       groupLabel: "",
    //       menus: [
    //         {
    //           href: `${webUser}/task`,
    //           label: t("task.task"),
    //           active: pathname.includes("/task") && !pathname.includes("/guard-task"),
    //           icon: <ListTodo className="size-5" />,
    //           submenus: [],
    //         },
    //       ],
    //     },
    //   ]
    //   : []),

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

    ...(cmpMissedSelfieList &&
      [UserType.COMPANY, UserType.SUPERVISOR].includes(adminData.userType)
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/selfie-reminders/missed`,
              label: t("selfie_reminder.missed_selfie_actions"),
              active: pathname.includes("selfie-reminders"),
              icon: <Camera className="size-5" />,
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

    ...(adminSettingList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/admin-setting`,
              label: t("general_module.common_setting"),
              active: pathname.includes("/admin-setting"),
              icon: <SettingsIcon className="size-5" />,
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
                {
                  href: `/${lng}/${webUser}/guard-notes/site`,
                  label: t("notes.site_notes"),
                  active: pathname.includes("guard-notes/site"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/guard`,
                  label: t("notes.employee_notes"),
                  active: pathname.includes("guard-notes/guard"),
                },
              ],
            },
          ],
        },
      ]
      : []),

    ...(cmpProfileRequestList || cmpEmployeeActivationRequestList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("employee_request.employee_requests") || "Employee Requests",
              active:
                pathname.includes("profile-update-requests") ||
                pathname.includes("employee-activation-requests"),
              icon: <GuardIcon className="size-5" />,
              submenus: [
                ...(cmpProfileRequestList
                  ? [
                    {
                      href: `/${lng}/${webUser}/profile-update-requests`,
                      label: t("profile_request.profile_update_requests"),
                      active: pathname.includes("profile-update-requests"),
                    },
                  ]
                  : []),
                ...(cmpEmployeeActivationRequestList
                  ? [
                    {
                      href: `/${lng}/${webUser}/employee-activation-requests`,
                      label: t("employee_activation_request.employee_activation_requests"),
                      active: pathname.includes("employee-activation-requests"),
                    },
                  ]
                  : []),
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

    ...(cmpNewsList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: cmpNewsManagementList ? "" : `${webUser}/news/assign`,
              label: t("news.news"),
              active: pathname.includes("/news"),
              icon: <Newspaper className="size-5" />,
              submenus: cmpNewsManagementList
                ? [
                  {
                    href: `/${lng}/${webUser}/news/create`,
                    label: t("news.create_news") || "Create News",
                    active: pathname.includes("/news/create"),
                  },
                  {
                    href: `/${lng}/${webUser}/news/assign`,
                    label: t("news.assign_news") || "Assign News",
                    active: pathname.includes("/news/assign"),
                  },
                ]
                : [],
            },
          ],
        },
      ]
      : []),

    ...(cmpAnnouncementList
      ? [
        {
          groupLabel: "",
          menus: [
            {
              href: cmpAnnouncementManagementList ? "" : `${webUser}/announcement/assign`,
              label: t("announcement.announcement"),
              active: pathname.includes("/announcement"),
              icon: <Megaphone className="size-5" />,
              submenus: cmpAnnouncementManagementList
                ? [
                  {
                    href: `/${lng}/${webUser}/announcement/create`,
                    label: t("announcement.create_announcement") || "Create Announcement",
                    active: pathname.includes("/announcement/create"),
                  },
                  {
                    href: `/${lng}/${webUser}/announcement/assign`,
                    label: t("announcement.assign_announcement") || "Assign Announcement",
                    active: pathname.includes("/announcement/assign"),
                  },
                ]
                : [],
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
                pathname.includes("settings/leave-setting") ||
                pathname.includes("settings/attendance-days-setting") ||
                pathname.includes("settings/selfie-reminder-setting"),
              icon: <SettingsIcon className="size-5" />,
              submenus: [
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
                ...([UserType.COMPANY].includes(adminData.userType) ||
                  ([UserType.SUPERVISOR].includes(adminData.userType) &&
                    permissions.includes("common_setting_view"))
                  ? [
                    {
                      href: `/${lng}/${webUser}/settings/selfie-reminder-setting`,
                      label: t("general_module.selfie_reminder_setting"),
                      active: pathname.includes("/settings/selfie-reminder-setting"),
                    },
                  ]
                  : []),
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
        // TODO: Uncomment when site side selfie reminder is enabled
        // {
        //   groupLabel: "",
        //   menus: [
        //     {
        //       href: `${webUser}/selfie-reminders/missed`,
        //       label: t("selfie_reminder.missed_selfie_actions"),
        //       active: pathname.includes("selfie-reminders"),
        //       icon: <Camera className="size-5" />,
        //       submenus: [],
        //     },
        //   ],
        // },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/penalties/list`,
              label: t("penalty.penalties") || "Penalties",
              active: pathname.includes("penalties"),
              icon: <CircleDollarSign className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: "",
              label: t("task.task"),
              active: pathname.includes("/task-detail") || pathname.includes("/guard-task") || pathname.includes("/task"),
              icon: <TaskIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/guard-task`,
                  label: t("task.site_task") || "Site Task",
                  active: pathname.includes("/guard-task"),
                },
                {
                  href: `/${lng}/${webUser}/task?userType=5`,
                  label: t("task.employee_task") || "Employee Task",
                  active: (pathname.includes("/task") && searchParams?.get("userType") === "5") || pathname.includes("/task-details"),
                },
              ],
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
                  href: `/${lng}/${webUser}/guard-notes/site`,
                  label: t("notes.site_notes"),
                  active: pathname.includes("guard-notes/site"),
                },
                {
                  href: `/${lng}/${webUser}/guard-notes/guard`,
                  label: t("notes.guard_notes"),
                  active: pathname.includes("guard-notes/guard"),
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
              label: t("employee_request.employee_requests") || "Employee Requests",
              active:
                pathname.includes("profile-update-requests") ||
                pathname.includes("employee-activation-requests"),
              icon: <GuardIcon className="size-5" />,
              submenus: [
                {
                  href: `/${lng}/${webUser}/profile-update-requests`,
                  label: t("profile_request.profile_update_requests"),
                  active: pathname.includes("profile-update-requests"),
                },
                {
                  href: `/${lng}/${webUser}/employee-activation-requests`,
                  label: t("employee_activation_request.employee_activation_requests"),
                  active: pathname.includes("employee-activation-requests"),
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
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/news`,
              label: t("news.news"),
              active: pathname.includes("/news"),
              icon: <Newspaper className="size-5" />,
              submenus: [],
            },
          ],
        },
        {
          groupLabel: "",
          menus: [
            {
              href: `${webUser}/announcement`,
              label: t("announcement.announcement"),
              active: pathname.includes("/announcement"),
              icon: <Megaphone className="size-5" />,
              submenus: [],
            },
          ],
        },
      ]
      : []),
  ];
}
